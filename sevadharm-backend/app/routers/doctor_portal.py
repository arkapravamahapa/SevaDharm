from datetime import datetime, timezone
from typing import Dict, List, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.database import get_supabase_client

router = APIRouter(prefix="/api/doctor", tags=["doctor_portal"])


class ReportRequestPayload(BaseModel):
    appointment_id: Optional[str] = None
    doctor_id: str
    pharmacy_id: Optional[str] = None
    patient_email: str
    patient_name: str
    requested_items: List[str] = Field(min_length=1)


class ReportReviewPayload(BaseModel):
    doctor_notes: Optional[str] = None


class DoctorProfileUpdatePayload(BaseModel):
    name: Optional[str] = None
    specialty: Optional[str] = None
    qualification: Optional[str] = None
    consultation_fee: Optional[float] = None
    hospital_affiliation: Optional[str] = None
    is_available: Optional[bool] = None


@router.get("/reports")
def list_doctor_reports(doctor_id: str = Query(...)) -> Dict[str, List[dict]]:
    supabase = get_supabase_client()
    rows = (
        supabase.table("doctor_report_requests")
        .select("*")
        .eq("doctor_id", doctor_id)
        .order("created_at", desc=True)
        .execute()
    ).data or []
    return {
        "waiting_for_upload": [r for r in rows if r.get("status") == "waiting_for_upload"],
        "ready_to_review": [r for r in rows if r.get("status") == "ready_to_review"],
        "reviewed": [r for r in rows if r.get("status") == "reviewed"],
    }


@router.post("/reports/request")
def create_report_request(payload: ReportRequestPayload) -> dict:
    supabase = get_supabase_client()
    row = {
        "appointment_id": payload.appointment_id,
        "doctor_id": payload.doctor_id,
        "pharmacy_id": payload.pharmacy_id,
        "patient_email": payload.patient_email.strip(),
        "patient_name": payload.patient_name,
        "requested_items": payload.requested_items,
        "status": "waiting_for_upload",
    }
    res = supabase.table("doctor_report_requests").insert(row).execute()
    return {"status": "ok", "data": (res.data or [{}])[0]}


@router.post("/reports/{report_id}/review")
def mark_report_reviewed(report_id: str, payload: ReportReviewPayload) -> dict:
    supabase = get_supabase_client()
    now_iso = datetime.now(timezone.utc).isoformat()
    res = (
        supabase.table("doctor_report_requests")
        .update({"status": "reviewed", "doctor_notes": payload.doctor_notes, "reviewed_at": now_iso})
        .eq("id", report_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Report request not found.")
    return {"status": "ok", "data": res.data[0]}


@router.get("/profile")
def get_doctor_profile(doctor_id: str = Query(...)) -> dict:
    supabase = get_supabase_client()
    rows = supabase.table("doctors").select("*").eq("id", doctor_id).limit(1).execute().data or []
    if not rows:
        raise HTTPException(status_code=404, detail="Doctor profile not found.")
    return {"status": "ok", "data": rows[0]}


@router.put("/profile")
def update_doctor_profile(doctor_id: str, payload: DoctorProfileUpdatePayload) -> dict:
    supabase = get_supabase_client()
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    res = supabase.table("doctors").update(updates).eq("id", doctor_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Doctor profile not found.")
    return {"status": "ok", "data": res.data[0]}