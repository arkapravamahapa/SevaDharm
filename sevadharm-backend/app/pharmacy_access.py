from fastapi import HTTPException

from app.database import get_supabase_client


def require_approved_pharmacy(pharmacy_id: str) -> None:
    rows = (
        get_supabase_client()
        .table("pharmacies")
        .select("id,verification_status")
        .eq("id", pharmacy_id)
        .limit(1)
        .execute()
    ).data or []
    if not rows:
        raise HTTPException(status_code=404, detail="Pharmacy not found.")
    if rows[0].get("verification_status") != "approved":
        raise HTTPException(status_code=403, detail="Pharmacy approval is required.")
