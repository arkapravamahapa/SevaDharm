import hashlib
import hmac
import os
import secrets
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.database import get_supabase_client
from app.pharmacy_access import require_approved_pharmacy

router = APIRouter(prefix="/api", tags=["chambers"])

OTP_SECRET = os.getenv("DOCTOR_OTP_SECRET", "change-me-in-render-env")


def _hash_otp(otp_code: str) -> str:
    return hmac.new(OTP_SECRET.encode("utf-8"), otp_code.encode("utf-8"), hashlib.sha256).hexdigest()


def _audit(supabase: Any, action: str, details: Dict[str, Any], user_id: Optional[str] = None) -> None:
    try:
        supabase.table("audit_logs").insert({"user_id": user_id, "action": action, "details": details}).execute()
    except Exception:
        pass


class RequestOtpPayload(BaseModel):
    pharmacy_id: str
    doctor_id: str
    channel: str = Field(default="sms", pattern="^(sms|email|app)$")
    requested_by_user_id: Optional[str] = None


class VerifyOtpPayload(BaseModel):
    pharmacy_id: str
    doctor_id: str
    otp_code: str = Field(min_length=4, max_length=8)
    verified_by_user_id: Optional[str] = None


class ChamberRequestPayload(BaseModel):
    pharmacy_id: str
    doctor_id: str
    request_type: str = Field(default="new_chamber", pattern="^(new_chamber|renewal)$")
    consultation_mode: str = Field(default="in_pharmacy", pattern="^(in_pharmacy|video|hybrid)$")
    days_of_week: List[str] = Field(min_length=1)
    slot_window: str
    slot_minutes: int = Field(default=15, ge=5, le=120)
    max_slots_per_day: int = Field(default=12, ge=1, le=200)
    fee: float = Field(default=500.0, ge=0)
    requested_months: int = Field(default=3)
    note: Optional[str] = None


class ChamberDecisionPayload(BaseModel):
    decision: str = Field(pattern="^(approve|decline)$")
    approved_months: Optional[int] = Field(default=None)
    decision_reason: Optional[str] = None
    actor_user_id: Optional[str] = None


@router.post("/pharmacy/doctors/request-otp")
def request_doctor_otp(payload: RequestOtpPayload) -> Dict[str, Any]:
    require_approved_pharmacy(payload.pharmacy_id)
    supabase = get_supabase_client()
    otp_code = f"{secrets.randbelow(900000) + 100000}"
    expires_at = (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()

    row = {
        "pharmacy_id": payload.pharmacy_id,
        "doctor_id": payload.doctor_id,
        "channel": payload.channel,
        "otp_hash": _hash_otp(otp_code),
        "attempts": 0,
        "max_attempts": 5,
        "expires_at": expires_at,
    }
    res = supabase.table("doctor_verification_otps").insert(row).execute()
    otp_id = (res.data or [{}])[0].get("id")

    # Hook your SMS/email/push dispatcher here; never return otp_code in production responses.
    _audit(
        supabase,
        "doctor_otp_requested",
        {"otp_id": otp_id, "pharmacy_id": payload.pharmacy_id, "doctor_id": payload.doctor_id, "channel": payload.channel},
        payload.requested_by_user_id,
    )
    return {"status": "ok", "otp_id": otp_id, "expires_at": expires_at, "channel": payload.channel}


@router.post("/pharmacy/doctors/verify-otp")
def verify_doctor_otp(payload: VerifyOtpPayload) -> Dict[str, Any]:
    require_approved_pharmacy(payload.pharmacy_id)
    supabase = get_supabase_client()
    rows = (
        supabase.table("doctor_verification_otps")
        .select("*")
        .eq("pharmacy_id", payload.pharmacy_id)
        .eq("doctor_id", payload.doctor_id)
        .is_("verified_at", "null")
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    ).data or []

    if not rows:
        raise HTTPException(status_code=404, detail="No pending OTP found for this pharmacy and doctor.")

    record = rows[0]
    if record["attempts"] >= record["max_attempts"]:
        raise HTTPException(status_code=429, detail="Maximum OTP attempts exceeded.")

    expires_dt = datetime.fromisoformat(record["expires_at"].replace("Z", "+00:00"))
    if datetime.now(timezone.utc) > expires_dt:
        raise HTTPException(status_code=400, detail="OTP has expired.")

    expected_hash = _hash_otp(payload.otp_code.strip())
    if not hmac.compare_digest(expected_hash, record["otp_hash"]):
        next_attempts = record["attempts"] + 1
        supabase.table("doctor_verification_otps").update({"attempts": next_attempts}).eq("id", record["id"]).execute()
        raise HTTPException(status_code=400, detail="Invalid OTP code.")

    verified_at = datetime.now(timezone.utc).isoformat()
    supabase.table("doctor_verification_otps").update({"verified_at": verified_at}).eq("id", record["id"]).execute()
    _audit(
        supabase,
        "doctor_otp_verified",
        {"otp_id": record["id"], "pharmacy_id": payload.pharmacy_id, "doctor_id": payload.doctor_id},
        payload.verified_by_user_id,
    )
    return {"status": "ok", "verified": True, "otp_id": record["id"], "verified_at": verified_at}


@router.get("/chambers/requests")
def list_chamber_requests(
    doctor_id: Optional[str] = Query(default=None),
    pharmacy_id: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    supabase = get_supabase_client()
    query = supabase.table("doctor_chamber_approvals").select("*")
    if doctor_id:
        query = query.eq("doctor_id", doctor_id)
    if pharmacy_id:
        query = query.eq("pharmacy_id", pharmacy_id)
    if status:
        query = query.eq("status", status)
    data = (query.order("created_at", desc=True).execute()).data or []
    return {"status": "ok", "data": data}


@router.post("/chambers/requests")
def create_chamber_request(payload: ChamberRequestPayload) -> Dict[str, Any]:
    if payload.requested_months not in (1, 3, 6):
        raise HTTPException(status_code=400, detail="requested_months must be 1, 3, or 6.")

    supabase = get_supabase_client()
    row = {
        "pharmacy_id": payload.pharmacy_id,
        "doctor_id": payload.doctor_id,
        "request_type": payload.request_type,
        "consultation_mode": payload.consultation_mode,
        "days_of_week": payload.days_of_week,
        "slot_window": payload.slot_window,
        "slot_minutes": payload.slot_minutes,
        "max_slots_per_day": payload.max_slots_per_day,
        "fee": payload.fee,
        "requested_months": payload.requested_months,
        "status": "pending",
        "note": payload.note,
    }
    res = supabase.table("doctor_chamber_approvals").insert(row).execute()
    created = (res.data or [{}])[0]
    return {"status": "ok", "data": created}


@router.post("/chambers/{approval_id}/decide")
def decide_chamber_request(approval_id: str, payload: ChamberDecisionPayload) -> Dict[str, Any]:
    supabase = get_supabase_client()
    existing_rows = (
        supabase.table("doctor_chamber_approvals").select("*").eq("id", approval_id).limit(1).execute()
    ).data or []
    if not existing_rows:
        raise HTTPException(status_code=404, detail="Chamber approval request not found.")

    req = existing_rows[0]
    now_iso = datetime.now(timezone.utc).isoformat()

    if payload.decision == "decline":
        update_data = {
            "status": "declined",
            "decision_reason": payload.decision_reason,
            "decided_at": now_iso,
            "updated_at": now_iso,
        }
    else:
        months = payload.approved_months or req.get("requested_months") or 3
        if months not in (1, 3, 6):
            raise HTTPException(status_code=400, detail="approved_months must be 1, 3, or 6.")
        start_dt = date.today()
        end_dt = start_dt + timedelta(days=30 * months)
        update_data = {
            "status": "approved",
            "approved_months": months,
            "valid_from": start_dt.isoformat(),
            "valid_until": end_dt.isoformat(),
            "decision_reason": payload.decision_reason,
            "decided_at": now_iso,
            "updated_at": now_iso,
        }

    res = supabase.table("doctor_chamber_approvals").update(update_data).eq("id", approval_id).execute()
    updated = (res.data or [{}])[0]
    _audit(supabase, "chamber_decision", {"approval_id": approval_id, "decision": payload.decision}, payload.actor_user_id)
    return {"status": "ok", "data": updated}


@router.post("/chambers/{approval_id}/end")
def end_chamber_approval(approval_id: str, actor_user_id: Optional[str] = None) -> Dict[str, Any]:
    supabase = get_supabase_client()
    now_iso = datetime.now(timezone.utc).isoformat()
    res = (
        supabase.table("doctor_chamber_approvals")
        .update({"status": "ended", "valid_until": date.today().isoformat(), "updated_at": now_iso})
        .eq("id", approval_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Chamber approval not found.")
    _audit(supabase, "chamber_ended", {"approval_id": approval_id}, actor_user_id)
    return {"status": "ok", "data": res.data[0]}


@router.get("/doctors/{doctor_id}/calendar")
def get_doctor_calendar(doctor_id: str) -> Dict[str, Any]:
    supabase = get_supabase_client()
    chambers = (
        supabase.table("doctor_chamber_approvals")
        .select("*")
        .eq("doctor_id", doctor_id)
        .in_("status", ["pending", "approved"])
        .execute()
    ).data or []
    appointments = (
        supabase.table("appointments")
        .select("id,patient_name,scheduled_at,status,appointment_type,room_url")
        .eq("doctor_id", doctor_id)
        .order("scheduled_at", desc=False)
        .execute()
    ).data or []
    return {"status": "ok", "chambers": chambers, "appointments": appointments}