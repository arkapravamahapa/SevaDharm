from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.database import get_supabase_client
from app.pharmacy_access import require_approved_pharmacy

router = APIRouter(prefix="/api/pharmacy", tags=["pharmacy"])
admin_router = APIRouter(prefix="/api/admin", tags=["pharmacy administration"])


class PharmacyApplicationPayload(BaseModel):
    name: str
    owner_name: str
    phone: str
    email: str
    city: str
    state: str
    address: str
    drug_license_no: str
    gst_no: str
    owner_user_id: str


class PharmacyReviewPayload(BaseModel):
    decision: Literal["approved", "rejected", "suspended"]
    rejection_reason: Optional[str] = None
    reviewed_by: str


@router.post("/register")
def register_pharmacy(payload: PharmacyApplicationPayload) -> Dict[str, Any]:
    application = {**payload.model_dump(), "verification_status": "pending"}
    result = get_supabase_client().table("pharmacies").insert(application).execute()
    rows = result.data or []
    if not rows or not rows[0].get("id"):
        raise HTTPException(status_code=500, detail="Pharmacy application could not be created.")
    return {
        "pharmacy_id": rows[0]["id"],
        "verification_status": "pending",
    }


@admin_router.get("/pharmacies/pending")
def list_pending_pharmacies() -> List[Dict[str, Any]]:
    rows = (
        get_supabase_client()
        .table("pharmacies")
        .select("*")
        .eq("verification_status", "pending")
        .order("created_at", desc=False)
        .execute()
    ).data or []
    return rows


@admin_router.post("/pharmacies/{pharmacy_id}/review")
def review_pharmacy(pharmacy_id: str, payload: PharmacyReviewPayload) -> Dict[str, Any]:
    if payload.decision == "rejected" and not (payload.rejection_reason or "").strip():
        raise HTTPException(status_code=400, detail="rejection_reason is required when rejecting a pharmacy.")

    supabase = get_supabase_client()
    existing = (
        supabase.table("pharmacies")
        .select("id")
        .eq("id", pharmacy_id)
        .limit(1)
        .execute()
    ).data or []
    if not existing:
        raise HTTPException(status_code=404, detail="Pharmacy not found.")

    supabase.table("pharmacies").update(
        {
            "verification_status": payload.decision,
            "rejection_reason": payload.rejection_reason.strip() if payload.rejection_reason else None,
            "reviewed_at": datetime.now(timezone.utc).isoformat(),
            "reviewed_by": payload.reviewed_by,
        }
    ).eq("id", pharmacy_id).execute()
    return {"pharmacy_id": pharmacy_id, "verification_status": payload.decision}


def _q2(val: Decimal) -> Decimal:
    return val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


class ConsentSavePayload(BaseModel):
    pharmacy_id: str
    patient_email: str
    patient_name: str
    doctor_name: Optional[str] = "Specialist"
    rx_number: Optional[str] = None
    summary_details: str
    confidence_score: Optional[float] = None
    verified_items: List[Dict[str, Any]] = Field(default_factory=list)


class InvoiceItemInput(BaseModel):
    medicine_id: Optional[str] = None
    batch_id: Optional[str] = None
    item_name: str
    quantity: int = Field(gt=0)
    unit_price: float = Field(ge=0)
    gst_rate: float = Field(default=12.0, ge=0, le=28)


class CreateInvoicePayload(BaseModel):
    pharmacy_id: str
    invoice_no: str
    patient_email: Optional[str] = None
    customer_name: str
    prescribing_doctor: Optional[str] = None
    payment_mode: str = Field(default="UPI", pattern="^(Cash|UPI|Card|Cheque|Credit)$")
    discount_percent: float = Field(default=0.0, ge=0, le=100)
    cash_received: float = Field(default=0.0, ge=0)
    items: List[InvoiceItemInput] = Field(min_length=1)


class ReturnInvoicePayload(BaseModel):
    pharmacy_id: str
    return_no: str
    refund_mode: str = Field(default="Cash")
    items: List[Dict[str, Any]] = Field(min_length=1)


class ReceivePoPayload(BaseModel):
    pharmacy_id: str
    batches: List[Dict[str, Any]] = Field(default_factory=list)


class AttendanceUnlockPayload(BaseModel):
    pharmacy_id: str
    staff_id: str
    pin: str = Field(min_length=4, max_length=8)


class AttendancePunchPayload(BaseModel):
    pharmacy_id: str
    staff_id: str
    admin_marked: bool = False
    biometric_punched: bool = False


class WalletRechargePayload(BaseModel):
    pharmacy_id: str
    amount: float = Field(gt=0)


class SettingsUpdatePayload(BaseModel):
    name: Optional[str] = None
    owner_name: Optional[str] = None
    gstin: Optional[str] = None
    drug_license: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    invoice_prefix: Optional[str] = None
    low_stock_threshold: Optional[int] = None
    expiry_alert_days: Optional[int] = None


@router.get("/dashboard")
def pharmacy_dashboard(pharmacy_id: str = Query(...)) -> Dict[str, Any]:
    require_approved_pharmacy(pharmacy_id)
    supabase = get_supabase_client()
    invoices = (
        supabase.table("pharmacy_invoices").select("*").eq("pharmacy_id", pharmacy_id).order("created_at", desc=True).limit(20).execute()
    ).data or []
    prescriptions = (
        supabase.table("pharmacy_prescriptions").select("*").eq("pharmacy_id", pharmacy_id).order("created_at", desc=True).limit(20).execute()
    ).data or []
    refills = (
        supabase.table("pharmacy_refill_reminders").select("*").eq("pharmacy_id", pharmacy_id).order("due_date", desc=False).execute()
    ).data or []
    batches = (
        supabase.table("pharmacy_inventory_batches").select("*").eq("pharmacy_id", pharmacy_id).execute()
    ).data or []

    today_str = date.today().isoformat()
    today_invoices = [i for i in invoices if str(i.get("created_at", "")).startswith(today_str)]
    today_sales = sum(float(i.get("grand_total") or 0) for i in today_invoices)
    pending_rx = [p for p in prescriptions if p.get("status") in ("uploaded", "ai_reviewed", "consent_pending")]
    due_refills = [r for r in refills if r.get("status") != "billed" and str(r.get("due_date", "")) <= today_str]
    low_stock_batches = [b for b in batches if int(b.get("quantity_available") or 0) <= 30]

    return {
        "status": "ok",
        "kpis": {
            "today_sales": round(today_sales, 2),
            "bills_today": len(today_invoices),
            "pending_prescriptions": len(pending_rx),
            "refills_due": len(due_refills),
            "low_or_out_of_stock": len(low_stock_batches),
        },
        "action_required": pending_rx[:10],
        "recent_bills": invoices[:10],
        "refills": refills[:15],
    }


@router.post("/prescriptions/{rx_id}/consent-save")
def save_prescription_with_consent(rx_id: str, payload: ConsentSavePayload) -> Dict[str, Any]:
    supabase = get_supabase_client()
    now_iso = datetime.now(timezone.utc).isoformat()

    record_row = {
        "patient_email": payload.patient_email.strip(),
        "record_type": "Prescription",
        "title": f"Pharmacy Verified Rx {payload.rx_number or rx_id[:8]}",
        "doctor_name": payload.doctor_name or "Specialist",
        "date": date.today().isoformat(),
        "details": payload.summary_details,
        "relation": "Self",
    }
    med_res = supabase.table("medical_records").insert(record_row).execute()
    med_id = (med_res.data or [{}])[0].get("id")

    rx_update = {
        "status": "verified",
        "consent_verified_at": now_iso,
        "extracted_items": payload.verified_items,
        "confidence_score": payload.confidence_score,
        "medical_record_id": med_id,
    }
    supabase.table("pharmacy_prescriptions").update(rx_update).eq("id", rx_id).execute()

    try:
        supabase.table("audit_logs").insert(
            {
                "action": "pharmacy_prescription_consent_saved",
                "details": {"rx_id": rx_id, "pharmacy_id": payload.pharmacy_id, "medical_record_id": med_id},
            }
        ).execute()
    except Exception:
        pass

    return {"status": "ok", "rx_id": rx_id, "medical_record_id": med_id}


@router.get("/refills")
def list_refills(pharmacy_id: str = Query(...)) -> Dict[str, Any]:
    require_approved_pharmacy(pharmacy_id)
    supabase = get_supabase_client()
    rows = (
        supabase.table("pharmacy_refill_reminders").select("*").eq("pharmacy_id", pharmacy_id).order("due_date", desc=False).execute()
    ).data or []
    return {"status": "ok", "data": rows}


@router.post("/refills/{refill_id}/remind")
def remind_refill(refill_id: str) -> Dict[str, Any]:
    supabase = get_supabase_client()
    refill_rows = (
        supabase.table("pharmacy_refill_reminders")
        .select("pharmacy_id")
        .eq("id", refill_id)
        .limit(1)
        .execute()
    ).data or []
    if not refill_rows:
        raise HTTPException(status_code=404, detail="Refill reminder not found.")
    require_approved_pharmacy(refill_rows[0]["pharmacy_id"])
    now_iso = datetime.now(timezone.utc).isoformat()
    res = (
        supabase.table("pharmacy_refill_reminders")
        .update({"status": "reminded", "last_reminded_at": now_iso})
        .eq("id", refill_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Refill reminder not found.")
    return {"status": "ok", "data": res.data[0]}


@router.post("/pos/invoices")
def create_pos_invoice(payload: CreateInvoicePayload) -> Dict[str, Any]:
    require_approved_pharmacy(payload.pharmacy_id)
    supabase = get_supabase_client()
    subtotal = Decimal("0.00")
    gst_total = Decimal("0.00")
    item_rows: List[Dict[str, Any]] = []

    for item in payload.items:
        line_base = Decimal(str(item.unit_price)) * Decimal(item.quantity)
        line_gst = line_base * (Decimal(str(item.gst_rate)) / Decimal("100"))
        line_total = _q2(line_base + line_gst)
        subtotal += line_base
        gst_total += line_gst
        item_rows.append(
            {
                "medicine_id": item.medicine_id,
                "batch_id": item.batch_id,
                "item_name": item.item_name,
                "quantity": item.quantity,
                "unit_price": float(_q2(Decimal(str(item.unit_price)))),
                "gst_rate": item.gst_rate,
                "line_total": float(line_total),
            }
        )

    discount_amount = _q2(subtotal * (Decimal(str(payload.discount_percent)) / Decimal("100")))
    taxable_amount = _q2(max(Decimal("0.00"), subtotal - discount_amount))
    gst_amount = _q2(gst_total)
    raw_grand = taxable_amount + gst_amount
    grand_total = raw_grand.quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    round_off = _q2(grand_total - raw_grand)

    inv_row = {
        "pharmacy_id": payload.pharmacy_id,
        "invoice_no": payload.invoice_no,
        "patient_email": payload.patient_email,
        "customer_name": payload.customer_name,
        "prescribing_doctor": payload.prescribing_doctor,
        "payment_mode": payload.payment_mode,
        "subtotal": float(_q2(subtotal)),
        "discount_amount": float(discount_amount),
        "taxable_amount": float(taxable_amount),
        "gst_amount": float(gst_amount),
        "round_off": float(round_off),
        "grand_total": float(grand_total),
        "cash_received": payload.cash_received,
        "status": "paid",
    }
    inv_res = supabase.table("pharmacy_invoices").insert(inv_row).execute()
    created_inv = (inv_res.data or [{}])[0]
    invoice_id = created_inv.get("id")

    for row in item_rows:
        row["invoice_id"] = invoice_id
    if item_rows:
        supabase.table("pharmacy_invoice_items").insert(item_rows).execute()

    # Decrement batch quantities where batch_id is supplied
    for item in payload.items:
        if not item.batch_id:
            continue
        batch_rows = (
            supabase.table("pharmacy_inventory_batches").select("id,quantity_available").eq("id", item.batch_id).limit(1).execute()
        ).data or []
        if batch_rows:
            current_qty = int(batch_rows[0]["quantity_available"])
            new_qty = max(0, current_qty - item.quantity)
            supabase.table("pharmacy_inventory_batches").update({"quantity_available": new_qty}).eq("id", item.batch_id).execute()

    return {"status": "ok", "invoice": created_inv, "items": item_rows}


@router.get("/invoices")
def list_invoices(pharmacy_id: str = Query(...)) -> Dict[str, Any]:
    supabase = get_supabase_client()
    rows = (
        supabase.table("pharmacy_invoices").select("*").eq("pharmacy_id", pharmacy_id).order("created_at", desc=True).execute()
    ).data or []
    return {"status": "ok", "data": rows}


@router.post("/invoices/{invoice_id}/return")
def create_return(invoice_id: str, payload: ReturnInvoicePayload) -> Dict[str, Any]:
    supabase = get_supabase_client()
    refund_amount = sum(float(i.get("line_total") or 0) for i in payload.items)
    ret_row = {
        "pharmacy_id": payload.pharmacy_id,
        "invoice_id": invoice_id,
        "return_no": payload.return_no,
        "refund_mode": payload.refund_mode,
        "refund_amount": round(refund_amount, 2),
        "items": payload.items,
    }
    res = supabase.table("pharmacy_returns").insert(ret_row).execute()

    for item in payload.items:
        batch_id = item.get("batch_id")
        qty = int(item.get("quantity") or 0)
        if batch_id and qty > 0:
            batch_rows = (
                supabase.table("pharmacy_inventory_batches").select("quantity_available").eq("id", batch_id).limit(1).execute()
            ).data or []
            if batch_rows:
                new_qty = int(batch_rows[0]["quantity_available"]) + qty
                supabase.table("pharmacy_inventory_batches").update({"quantity_available": new_qty}).eq("id", batch_id).execute()

    supabase.table("pharmacy_invoices").update({"status": "partially_returned"}).eq("id", invoice_id).execute()
    return {"status": "ok", "data": (res.data or [{}])[0]}


@router.get("/inventory")
def get_inventory(pharmacy_id: str = Query(...)) -> Dict[str, Any]:
    require_approved_pharmacy(pharmacy_id)
    supabase = get_supabase_client()
    medicines = (supabase.table("pharmacy_medicines").select("*").eq("pharmacy_id", pharmacy_id).execute()).data or []
    batches = (supabase.table("pharmacy_inventory_batches").select("*").eq("pharmacy_id", pharmacy_id).execute()).data or []
    return {"status": "ok", "medicines": medicines, "batches": batches}


@router.get("/purchases")
def list_purchases(pharmacy_id: str = Query(...)) -> Dict[str, Any]:
    require_approved_pharmacy(pharmacy_id)
    supabase = get_supabase_client()
    pos = (
        supabase.table("pharmacy_purchase_orders").select("*").eq("pharmacy_id", pharmacy_id).order("created_at", desc=True).execute()
    ).data or []
    suppliers = (supabase.table("pharmacy_suppliers").select("*").eq("pharmacy_id", pharmacy_id).execute()).data or []
    return {"status": "ok", "purchase_orders": pos, "suppliers": suppliers}


@router.post("/purchases/{po_id}/receive")
def receive_purchase_order(po_id: str, payload: ReceivePoPayload) -> Dict[str, Any]:
    require_approved_pharmacy(payload.pharmacy_id)
    supabase = get_supabase_client()
    now_iso = datetime.now(timezone.utc).isoformat()
    res = (
        supabase.table("pharmacy_purchase_orders")
        .update({"status": "received", "received_at": now_iso})
        .eq("id", po_id)
        .eq("pharmacy_id", payload.pharmacy_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Purchase order not found.")

    if payload.batches:
        rows = [{**b, "pharmacy_id": payload.pharmacy_id} for b in payload.batches]
        supabase.table("pharmacy_inventory_batches").insert(rows).execute()

    return {"status": "ok", "data": res.data[0]}


@router.post("/attendance/unlock")
def unlock_attendance(payload: AttendanceUnlockPayload) -> Dict[str, Any]:
    supabase = get_supabase_client()
    staff_rows = (
        supabase.table("pharmacy_staff")
        .select("id,role,is_enabled")
        .eq("id", payload.staff_id)
        .eq("pharmacy_id", payload.pharmacy_id)
        .limit(1)
        .execute()
    ).data or []
    if not staff_rows or not staff_rows[0].get("is_enabled") or staff_rows[0].get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    # Compare against server-side hashed PIN in production; keep demo PIN strictly off in prod.
    return {"status": "ok", "unlocked": True}


@router.post("/attendance/punch")
def punch_attendance(payload: AttendancePunchPayload) -> Dict[str, Any]:
    supabase = get_supabase_client()
    today_str = date.today().isoformat()
    row = {
        "pharmacy_id": payload.pharmacy_id,
        "staff_id": payload.staff_id,
        "attendance_date": today_str,
        "admin_marked": payload.admin_marked,
        "biometric_punched": payload.biometric_punched,
    }
    res = supabase.table("pharmacy_attendance_logs").upsert(row, on_conflict="staff_id,attendance_date").execute()
    return {"status": "ok", "data": (res.data or [{}])[0]}


@router.get("/promotions")
def list_promotions(pharmacy_id: str = Query(...)) -> Dict[str, Any]:
    supabase = get_supabase_client()
    store = (supabase.table("pharmacies").select("wallet_balance").eq("id", pharmacy_id).limit(1).execute()).data or [{}]
    campaigns = (
        supabase.table("pharmacy_campaigns").select("*").eq("pharmacy_id", pharmacy_id).order("created_at", desc=True).execute()
    ).data or []
    return {"status": "ok", "wallet_balance": store[0].get("wallet_balance", 0), "campaigns": campaigns}


@router.post("/promotions/wallet/recharge")
def recharge_wallet(payload: WalletRechargePayload) -> Dict[str, Any]:
    supabase = get_supabase_client()
    rows = (supabase.table("pharmacies").select("wallet_balance").eq("id", payload.pharmacy_id).limit(1).execute()).data or []
    if not rows:
        raise HTTPException(status_code=404, detail="Pharmacy not found.")
    next_bal = float(rows[0].get("wallet_balance") or 0) + payload.amount
    res = supabase.table("pharmacies").update({"wallet_balance": next_bal}).eq("id", payload.pharmacy_id).execute()
    return {"status": "ok", "wallet_balance": (res.data or [{}])[0].get("wallet_balance", next_bal)}


@router.get("/settings")
def get_settings(pharmacy_id: str = Query(...)) -> Dict[str, Any]:
    require_approved_pharmacy(pharmacy_id)
    supabase = get_supabase_client()
    store_rows = (supabase.table("pharmacies").select("*").eq("id", pharmacy_id).limit(1).execute()).data or []
    if not store_rows:
        raise HTTPException(status_code=404, detail="Pharmacy not found.")
    staff = (supabase.table("pharmacy_staff").select("id,full_name,phone,role,can_access,is_enabled,last_login_at").eq("pharmacy_id", pharmacy_id).execute()).data or []
    return {"status": "ok", "pharmacy": store_rows[0], "staff": staff}


@router.put("/settings")
def update_settings(pharmacy_id: str, payload: SettingsUpdatePayload) -> Dict[str, Any]:
    require_approved_pharmacy(pharmacy_id)
    supabase = get_supabase_client()
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    res = supabase.table("pharmacies").update(updates).eq("id", pharmacy_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Pharmacy not found.")
    return {"status": "ok", "pharmacy": res.data[0]}