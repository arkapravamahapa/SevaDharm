import os
import time
import json
import asyncio
import math
import random
import re
import traceback
from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional
import httpx
import sentry_sdk
from google import genai
from google.genai import types
from fastapi import FastAPI, HTTPException, Depends, File, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator, model_validator
from supabase import create_client, Client
from dotenv import load_dotenv

# SlowAPI imports for rate limiting
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

# Import all your modular routers
from app.routers import hospitals, doctors, products, labs, records, triage_sos, webhooks
from app.report_decoder import decode_upload

# Import your security dependency
from dependencies import verify_supabase_token

from app.routers import chambers, doctor_portal, pharmacy

# Load environment variables securely
load_dotenv()

# ==========================================
# --- SENTRY ERROR TRACKING INITIALIZATION ---
# ==========================================
SENTRY_DSN = os.getenv("SENTRY_DSN")
if SENTRY_DSN:
    sentry_sdk.init(
        dsn=SENTRY_DSN,
        traces_sample_rate=1.0,
        profiles_sample_rate=1.0,
    )

# ==========================================
# --- SECURE CONFIGURATION ---
# ==========================================
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
DAILY_API_KEY = os.getenv("DAILY_API_KEY")
api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
GEMINI_API_KEY = api_key


def _get_gemini_client():
    api_key = GEMINI_API_KEY
    return genai.Client(api_key=api_key)

# Set to True to put the backend under maintenance mode
MAINTENANCE_MODE = os.getenv("MAINTENANCE_MODE", "false").strip().lower() == "true"

# Initialize Supabase Admin Client gracefully
if SUPABASE_URL and SUPABASE_KEY:
    supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
else:
    supabase = None

# ==========================================
# --- RATE LIMITER INITIALIZATION ---
# ==========================================
limiter = Limiter(key_func=get_remote_address)

# ==========================================
# --- APP INITIALIZATION ---
# ==========================================
app = FastAPI(
    title="SEVA-DHARM API",
    description="Production-Ready Modular Backend for the SEVA-DHARM Medical Platform",
    version="1.0.0"
)

# ==========================================
# --- MAINTENANCE MODE MIDDLEWARE ---
# ==========================================
@app.middleware("http")
async def check_maintenance_mode(request: Request, call_next):
    if MAINTENANCE_MODE and not request.url.path.startswith(
        ("/api/health", "/static", "/api/patient/dashboard", "/api/mobile")
    ):
        return JSONResponse(
            status_code=503,
            content={
                "status": "error",
                "message": "Seva-Dharm API is temporarily under maintenance to comply with updated government healthcare regulations."
            }
        )
    return await call_next(request)

# Register rate limiter exception handler and middleware
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

# ==========================================
# --- PRODUCTION CORS FIX ---
# ==========================================
ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:3000",
    "https://sevadharam.com",
    "https://www.sevadharam.com",
    "https://seva-dharm.vercel.app"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app", 
    allow_credentials=True,
    allow_methods=["*"], 
    allow_headers=["*"],
)

# Include routers in the main application
app.include_router(hospitals.router)
app.include_router(doctors.router)
app.include_router(products.router)
app.include_router(labs.router)
app.include_router(records.router)
app.include_router(triage_sos.router)
app.include_router(webhooks.router)
app.include_router(chambers.router)
app.include_router(pharmacy.router)
app.include_router(pharmacy.admin_router)
app.include_router(doctor_portal.router)
# ==========================================
# --- REQUEST MODELS ---
# ==========================================
class CheckoutConfirmation(BaseModel):
    appointment_id: str
    doctor_id: str
    patient_id: str

class ChatMessage(BaseModel):
    message: str
    patient_id: str = None

class UploadRequest(BaseModel):
    type: str
    patient_id: str = None

class LabBooking(BaseModel):
    test_name: str
    patient_id: str = None

# ==========================================
# --- HEALTH CHECK ROUTE ---
# ==========================================
@app.get("/api/health")
@limiter.limit("30/minute")
async def health_check(request: Request):
    return {"status": "success", "message": "SEVA-DHARM API is running smoothly on a modular architecture."}

# ==========================================
# --- MOBILE APP: FETCH DOCTORS (GET) ---
# ==========================================
@app.get("/api/doctors")
@limiter.limit("40/minute")
async def get_doctors(request: Request, specialty: str = None):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database missing.")
    try:
        query = supabase.table("doctors").select("*")
        if specialty and specialty != 'All':
            query = query.ilike("specialty", f"%{specialty}%")
        res = query.execute()
        return res.data if res.data else []
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==========================================
# --- MOBILE APP: PATIENT PROFILE (GET) ---
# ==========================================
_PROFILE_COLUMNS = {
    "phone", "full_name", "age", "gender", "blood_group", "preferred_language",
    "email", "role", "verification_status", "is_profile_complete", "document_url",
    "bio", "avatar_url", "fee", "location", "experience", "center_type",
    "emergency_beds", "lat", "lng", "credential_url", "available_slots",
    "available_days",
}
_BIOMETRIC_FIELDS = {
    "height_cm": ("height_cm", "height"),
    "weight_kg": ("weight_kg", "weight"),
    "blood_pressure": ("blood_pressure", "bp_reading"),
    "pulse_bpm": ("pulse_bpm",),
    "blood_sugar_mg_dl": ("blood_sugar_mg_dl", "sugar_mg_dl"),
    "spo2_percent": ("spo2_percent", "spo2_pct"),
    "smoking_habit": ("smoking_habit",),
    "alcohol_habit": ("alcohol_habit",),
    "physical_activity": ("physical_activity", "activity_level"),
    "diet_pattern": ("diet_pattern", "diet_habit"),
    "sleep_cycle": ("sleep_cycle", "sleep_avg"),
    "hydration_liters": ("hydration_liters", "water_intake"),
}
_PROFILE_BIOMETRIC_ALIASES = {
    "height_cm": "height_cm",
    "weight_kg": "weight_kg",
    "bmi": "bmi",
    "bmi_category": "bmi_category",
    "bp_reading": "blood_pressure",
    "pulse_bpm": "pulse_bpm",
    "sugar_mg_dl": "blood_sugar_mg_dl",
    "spo2_pct": "spo2_percent",
    "smoking_habit": "smoking_habit",
    "alcohol_habit": "alcohol_habit",
    "activity_level": "physical_activity",
    "diet_habit": "diet_pattern",
    "sleep_avg": "sleep_cycle",
    "water_intake": "hydration_liters",
}


def _number_or_none(value: Any) -> Optional[float]:
    try:
        number = float(value)
        return number if math.isfinite(number) else None
    except (TypeError, ValueError):
        return None


def _get_latest_patient_biometrics(patient_id: str) -> Dict[str, Any]:
    try:
        response = (
            supabase.table("patient_biometrics")
            .select("*")
            .eq("patient_id", patient_id)
            .order("recorded_at", desc=True)
            .limit(1)
            .execute()
        )
        return response.data[0] if response.data else {}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch patient biometrics: {str(e)}") from e


def _get_recent_consultations(patient_id: str) -> List[Dict[str, Any]]:
    last_error = None
    for order_column in ("scheduled_at", "appointment_date", "created_at"):
        try:
            response = (
                supabase.table("appointments")
                .select("*")
                .eq("patient_id", patient_id)
                .order(order_column, desc=True)
                .limit(10)
                .execute()
            )
            return response.data or []
        except Exception as e:
            message = str(e).lower()
            if order_column in message and (
                "column" in message or "schema cache" in message or "42703" in message
            ):
                last_error = e
                continue
            raise HTTPException(status_code=500, detail=f"Failed to fetch consultations: {str(e)}") from e
    raise HTTPException(status_code=500, detail=f"Failed to order recent consultations: {str(last_error)}") from last_error


def _build_patient_profile(profile: Dict[str, Any], patient_id: str) -> Dict[str, Any]:
    merged = dict(profile)
    full_name = profile.get("full_name") or profile.get("name")
    merged["full_name"] = full_name
    merged["name"] = full_name

    biometrics = _get_latest_patient_biometrics(patient_id)
    for profile_field, biometric_field in _PROFILE_BIOMETRIC_ALIASES.items():
        if biometric_field in biometrics:
            merged[profile_field] = biometrics[biometric_field]

    height_cm = _number_or_none(merged.get("height_cm"))
    weight_kg = _number_or_none(merged.get("weight_kg"))
    bmi = _number_or_none(merged.get("bmi"))
    if height_cm is not None and height_cm > 0 and weight_kg is not None and weight_kg > 0:
        bmi = weight_kg / ((height_cm / 100) ** 2)
        merged["bmi"] = bmi
    if bmi is not None:
        merged["bmi_category"] = (
            "Underweight" if bmi < 18.5
            else "Normal Weight" if bmi < 25
            else "Overweight" if bmi < 30
            else "Obese"
        )

    merged["recent_consultations"] = _get_recent_consultations(patient_id)
    return merged


@app.get("/api/patient/profile")
@limiter.limit("40/minute")
async def get_patient_profile(request: Request, patient_id: str = None):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database missing.")
    if not patient_id:
        raise HTTPException(status_code=400, detail="A patient_id is required.")
    try:
        response = (
            supabase.table("profiles")
            .select("*")
            .eq("id", patient_id)
            .limit(1)
            .execute()
        )
        if not response.data:
            raise HTTPException(status_code=404, detail="Patient profile not found.")
        profile = _build_patient_profile(response.data[0], patient_id)
        return {**profile, "profile": profile}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch patient profile: {str(e)}") from e

# ==========================================
# --- MOBILE APP: UPDATE PATIENT PROFILE (POST) ---
# ==========================================
@app.post("/api/patient/profile/update")
@limiter.limit("20/minute")
async def update_patient_profile(request: Request, body: dict):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database missing.")
    patient_id = body.get("patient_id") or body.get("id")
    if not patient_id:
        raise HTTPException(status_code=400, detail="A patient_id is required.")
    try:
        existing_response = (
            supabase.table("profiles")
            .select("*")
            .eq("id", patient_id)
            .limit(1)
            .execute()
        )
        profile_row = dict(existing_response.data[0]) if existing_response.data else {}
        profile_row["id"] = patient_id
        if "full_name" not in body and "name" in body:
            profile_row["full_name"] = body["name"]
        for key, value in body.items():
            if key in _PROFILE_COLUMNS:
                profile_row[key] = value
        profile_row["updated_at"] = datetime.now(timezone.utc).isoformat()
        saved = (
            supabase.table("profiles")
            .upsert(profile_row, on_conflict="id")
            .execute()
        )
        saved_profile = saved.data[0] if saved.data else profile_row

        biometric_keys = {key for keys in _BIOMETRIC_FIELDS.values() for key in keys}
        if biometric_keys.intersection(body):
            latest = _get_latest_patient_biometrics(patient_id)
            snapshot: Dict[str, Any] = {
                "patient_id": patient_id,
                "recorded_at": datetime.now(timezone.utc).isoformat(),
            }
            for column in _BIOMETRIC_FIELDS:
                if column in latest:
                    snapshot[column] = latest[column]
            for column, aliases in _BIOMETRIC_FIELDS.items():
                for alias in aliases:
                    if alias in body:
                        snapshot[column] = body[alias]
                        break
            for column in ("bmi", "bmi_category"):
                if column in latest:
                    snapshot[column] = latest[column]
            height_cm = _number_or_none(snapshot.get("height_cm"))
            weight_kg = _number_or_none(snapshot.get("weight_kg"))
            if height_cm is not None and height_cm > 0 and weight_kg is not None and weight_kg > 0:
                bmi = weight_kg / ((height_cm / 100) ** 2)
                snapshot["bmi"] = bmi
                snapshot["bmi_category"] = (
                    "Underweight" if bmi < 18.5
                    else "Normal Weight" if bmi < 25
                    else "Overweight" if bmi < 30
                    else "Obese"
                )
            elif any(key in body for key in ("height_cm", "height", "weight_kg", "weight")):
                snapshot.pop("bmi", None)
                snapshot.pop("bmi_category", None)
            supabase.table("patient_biometrics").insert(snapshot).execute()

        return {
            "status": "success",
            "message": "Profile updated.",
            "profile": _build_patient_profile(saved_profile, patient_id),
        }
    except Exception as e:
        if isinstance(e, HTTPException):
            raise
        raise HTTPException(status_code=500, detail=str(e))

# ==========================================
# --- MOBILE APP DASHBOARD (REAL DATABASE) ---
# ==========================================
@app.get("/api/patient/dashboard")
@limiter.limit("40/minute")
async def get_patient_dashboard(request: Request, patient_id: str = None):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database configuration missing.")

    next_appt = {"date": "No upcoming", "doctor": "Book now"}
    vitals_data = {"bmi": "N/A", "status": "Needs Update"}
    latest_report = {"title": "No Reports", "date": "N/A", "status": "Unknown"}

    # 1. Appointments (uses scheduled_at, with fallback order columns if needed)
    try:
        appt_res = None
        for order_col in ("scheduled_at", "appointment_date", "created_at"):
            try:
                appt_query = (
                    supabase.table("appointments")
                    .select("*, doctors(name)")
                    .eq("status", "scheduled")
                )
                if patient_id:
                    appt_query = appt_query.eq("patient_id", patient_id)
                appt_res = appt_query.order(order_col, desc=False).limit(1).execute()
                break
            except Exception as e:
                msg = str(e).lower()
                if order_col in msg and ("column" in msg or "schema cache" in msg or "42703" in msg):
                    continue
                raise

        if appt_res and appt_res.data:
            record = appt_res.data[0]
            doc_info = record.get("doctors")
            if isinstance(doc_info, list):
                doc_name = doc_info[0].get("name", "Unknown Doctor") if doc_info else "Unknown Doctor"
            elif isinstance(doc_info, dict):
                doc_name = doc_info.get("name", "Unknown Doctor")
            else:
                doc_name = "Unknown Doctor"

            appt_date = record.get("scheduled_at") or record.get("appointment_date") or "N/A"
            next_appt = {"date": str(appt_date), "doctor": doc_name}
    except Exception as e:
        if SENTRY_DSN:
            sentry_sdk.capture_exception(e)

    # 2. Vitals / Biometrics (prefers patient_biometrics.recorded_at, falls back to patient_vitals)
    try:
        if patient_id:
            bio_res = (
                supabase.table("patient_biometrics")
                .select("bmi, bmi_category, recorded_at")
                .eq("patient_id", patient_id)
                .order("recorded_at", desc=True)
                .limit(1)
                .execute()
            )
            if bio_res.data:
                b = bio_res.data[0]
                bmi_val = b.get("bmi")
                vitals_data = {
                    "bmi": str(bmi_val) if bmi_val is not None else "N/A",
                    "status": b.get("bmi_category") or "Recorded",
                }
            else:
                vitals_res = (
                    supabase.table("patient_vitals")
                    .select("*")
                    .eq("patient_id", patient_id)
                    .order("recorded_at", desc=True)
                    .limit(1)
                    .execute()
                )
                if vitals_res.data:
                    v = vitals_res.data[0]
                    bmi_val = v.get("bmi")
                    vitals_data = {
                        "bmi": str(bmi_val) if bmi_val is not None else "N/A",
                        "status": v.get("status") or v.get("stress_level") or "Recorded",
                    }
    except Exception as e:
        if SENTRY_DSN:
            sentry_sdk.capture_exception(e)

    # 3. Latest Lab Report (uses lab_reports if migrated; safely falls back to medical_records)
    try:
        rep_res = None
        reports_query = supabase.table("lab_reports").select("*")
        if patient_id:
            reports_query = reports_query.eq("patient_id", patient_id)
        try:
            rep_res = reports_query.order("created_at", desc=True).limit(1).execute()
            if rep_res.data:
                r = rep_res.data[0]
                latest_report = {
                    "title": r.get("title") or "Report",
                    "date": r.get("report_date") or "N/A",
                    "status": r.get("status") or "Pending",
                }
        except Exception:
            if patient_id:
                prof_res = (
                    supabase.table("profiles")
                    .select("email")
                    .eq("id", patient_id)
                    .limit(1)
                    .execute()
                )
                patient_email = prof_res.data[0].get("email") if prof_res.data else None
                if patient_email:
                    med_res = (
                        supabase.table("medical_records")
                        .select("title, date, record_type")
                        .eq("patient_email", patient_email)
                        .order("created_at", desc=True)
                        .limit(1)
                        .execute()
                    )
                    if med_res.data:
                        m = med_res.data[0]
                        latest_report = {
                            "title": m.get("title") or "Report",
                            "date": m.get("date") or "N/A",
                            "status": m.get("record_type") or "Recorded",
                        }
    except Exception as e:
        if SENTRY_DSN:
            sentry_sdk.capture_exception(e)

    return {
        "nextAppointment": next_appt,
        "vitals": vitals_data,
        "latestReport": latest_report,
        "healthScore": {"label": "Active", "value": 85},
    }

# ==========================================
# --- MOBILE APP NOTIFICATIONS (REAL DB) ---
# ==========================================
@app.get("/api/patient/notifications")
@limiter.limit("40/minute")
async def get_patient_notifications(request: Request, patient_id: str = None):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database configuration missing.")

    try:
        query = supabase.table("notifications").select("*").order("created_at", desc=True).limit(5)
        if patient_id:
            query = query.eq("patient_id", patient_id)
            
        notifs_res = query.execute()
        return notifs_res.data if notifs_res.data else []
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch notifications: {str(e)}")

# ==========================================
# --- MOBILE APP REMINDERS (REAL DB) ---
# ==========================================
@app.get("/api/patient/reminders")
@limiter.limit("40/minute")
async def get_patient_reminders(request: Request, patient_id: str = None):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database configuration missing.")

    try:
        query = supabase.table("medicine_reminders").select("time, period, name, dosage, due").order("created_at", desc=True).limit(10)
        if patient_id:
            query = query.eq("patient_id", patient_id)
            
        reminders_res = query.execute()
        return reminders_res.data if reminders_res.data else []
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch reminders: {str(e)}")

# ==========================================
# --- MOBILE APP PHARMACY PRODUCTS (REAL DB) ---
# ==========================================
@app.get("/api/pharmacy/products")
@limiter.limit("40/minute")
async def get_pharmacy_products(request: Request):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database configuration missing.")

    try:
        query = supabase.table("products").select("name, pack, price").eq("is_active", True).limit(15)
        products_res = query.execute()
        return products_res.data if products_res.data else []
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch products: {str(e)}")

# ==========================================
# --- MOBILE APP LAB REPORTS (REAL DB) ---
# ==========================================
@app.get("/api/patient/reports")
@limiter.limit("40/minute")
async def get_patient_reports(request: Request, patient_id: str = None):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database configuration missing.")

    try:
        query = supabase.table("lab_reports").select("title, report_date, status").order("created_at", desc=True).limit(5)
        if patient_id:
            query = query.eq("patient_id", patient_id)
            
        reports_res = query.execute()
        mapped_data = [
            {
                "title": r.get("title"),
                "date": r.get("report_date"),
                "status": r.get("status")
            } for r in (reports_res.data or [])
        ]
        return mapped_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch reports: {str(e)}")

# ==========================================
# --- MOBILE APP: SEVA AI CHATBOT (POST) ---
# ==========================================
@app.post("/api/ai/chat")
@limiter.limit("20/minute")
async def chat_with_seva_ai(request: Request, body: ChatMessage):
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=500, detail="Gemini API Key missing on server.")
    try:
        prompt = f"You are Seva AI, an empathetic Indian healthcare assistant. The patient says: '{body.message}'. Provide a concise, helpful response, and advise them to consult a doctor for severe symptoms."
        client = _get_gemini_client()
        try:
            response = await client.aio.models.generate_content(
                model="gemini-3.5-flash-lite",
                contents=prompt,
            )
        except Exception as primary_error:
            fallback_model = (os.getenv("GEMINI_FALLBACK_MODEL") or "").strip()
            if (
                not _is_transient_gemini_error(primary_error)
                or not fallback_model
                or fallback_model == "gemini-3.5-flash-lite"
            ):
                raise
            response = await client.aio.models.generate_content(
                model=fallback_model,
                contents=prompt,
            )
        return {"reply": response.text}
    except Exception as e:
        print("AI ROUTE ERROR:", repr(e), flush=True)
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

# ==========================================
# --- MOBILE APP: AI SYMPTOM ANALYZER (POST) ---
# ==========================================
class SymptomAnalysisResponse(BaseModel):
    severity: str
    color: Literal["emergency", "brand", "success"]
    score: int = Field(ge=0, le=100)
    possibleCauses: List[str]
    remedies: List[str]
    specialty: str
    urgent: bool

    @field_validator("remedies")
    @classmethod
    def reject_medication_recommendations(cls, remedies: List[str]) -> List[str]:
        prohibited_terms = re.compile(
            r"\b(medicines?|medications?|drugs?|prescriptions?|antibiotics?|"
            r"painkillers?|tablets?|pills?|capsules?|dosages?|doses?|"
            r"ibuprofen|paracetamol|acetaminophen|aspirin)\b",
            re.IGNORECASE,
        )
        if any(prohibited_terms.search(remedy) for remedy in remedies):
            raise ValueError("Remedies must not recommend medicines or drugs.")
        return remedies

    @model_validator(mode="after")
    def validate_urgent_color(self):
        if self.urgent != (self.color == "emergency"):
            raise ValueError("Urgent assessments must use the emergency color.")
        return self


class SymptomRequest(BaseModel):
    symptoms: Optional[str] = None
    message: Optional[str] = None
    patient_id: Optional[str] = None


def _is_transient_gemini_error(error: Exception) -> bool:
    code = getattr(error, "code", "")
    if callable(code):
        code = code()
    status_value = getattr(error, "status", "")
    if callable(status_value):
        status_value = status_value()
    details = f"{code} {status_value} {error}".upper()
    return any(marker in details for marker in ("429", "503", "UNAVAILABLE", "RESOURCE_EXHAUSTED"))


async def _generate_symptom_analysis(model_name: str, prompt: str):
    client = _get_gemini_client()
    for attempt in range(3):
        try:
            return await client.aio.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.2,
                ),
            )
        except Exception as e:
            if not _is_transient_gemini_error(e) or attempt == 2:
                raise
            await asyncio.sleep(0.2 * (2 ** attempt) + random.uniform(0, 0.1))


@app.post("/api/ai/analyze-symptoms", response_model=SymptomAnalysisResponse)
@limiter.limit("20/minute")
async def analyze_symptoms_ai(request: Request, body: SymptomRequest):
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=500, detail="Gemini API Key missing.")
    symptoms_text = body.symptoms or body.message
    if not symptoms_text or not symptoms_text.strip():
        raise HTTPException(status_code=400, detail="The symptom message must not be empty.")

    prompt = f"""
You are Seva-Dharm AI, a careful clinical triage assistant. Assess the patient's
symptoms without diagnosing. Return only a JSON object with these exact fields:
severity (concise human-readable triage level), color (exactly "emergency",
"brand", or "success"), score (integer 0 to 100), possibleCauses (short list),
remedies (practical non-drug self-care and safety steps), specialty, and urgent
(boolean). Never recommend or name any medicine, medication, drug, dose, or
prescription. For immediate danger, urgent must be true and color must be
"emergency"; otherwise urgent must be false and color must not be "emergency".
Encourage professional evaluation when symptoms are persistent, worsening, or
concerning. Do not invent patient details.

Patient symptoms: {symptoms_text.strip()}
"""
    try:
        try:
            response = await _generate_symptom_analysis("gemini-3.5-flash-lite", prompt)
        except Exception as primary_error:
            fallback_model = (os.getenv("GEMINI_FALLBACK_MODEL") or "").strip()
            if (
                not _is_transient_gemini_error(primary_error)
                or not fallback_model
                or fallback_model == "gemini-3.5-flash-lite"
            ):
                raise
            response = await _generate_symptom_analysis(fallback_model, prompt)
        clean_json = (response.text or "").strip()
        if clean_json.startswith("```"):
            clean_json = re.sub(r"^```(?:json)?\s*|\s*```$", "", clean_json, flags=re.IGNORECASE).strip()
        result = json.loads(clean_json)
        return SymptomAnalysisResponse(**result)
    except HTTPException:
        raise
    except Exception as e:
        print("AI ROUTE ERROR:", repr(e), flush=True)
        traceback.print_exc()
        response_status = 503 if _is_transient_gemini_error(e) else 500
        raise HTTPException(
            status_code=response_status,
            detail=f"Gemini symptom analysis failed: {str(e)}",
        ) from e


class ReportDecodeLabRow(BaseModel):
    name: str
    value: str
    unit: str = ""
    referenceRange: str = ""
    status: Literal["Normal", "Low", "High", "Borderline", "Unknown"] = "Unknown"


class ReportDecodeMetadata(BaseModel):
    filename: str
    content_type: str


class ReportDecodeResponse(BaseModel):
    explanation: str
    summary: str
    keyFindings: List[str]
    recommendations: List[str]
    labRows: List[ReportDecodeLabRow]
    metadata: Optional[ReportDecodeMetadata] = None


@app.post("/api/ai/decode-report", response_model=ReportDecodeResponse)
@limiter.limit("10/minute")
async def decode_lab_report(request: Request, file: UploadFile = File(...)):
    return await decode_upload(file)

# ==========================================
# --- MOBILE APP: FILE UPLOADS (POST) ---
# ==========================================
@app.post("/api/patient/upload-document")
@limiter.limit("10/minute")
async def register_document_upload(request: Request, body: UploadRequest):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database missing.")
    try:
        supabase.table("patient_uploads").insert({
            "patient_id": body.patient_id,
            "document_type": body.type,
            "status": "pending_review"
        }).execute()
        return {"status": "success", "message": "Document registered."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")

# ==========================================
# --- MOBILE APP: LAB TEST BOOKING (POST) ---
# ==========================================
@app.post("/api/labs/book")
@limiter.limit("10/minute")
async def book_lab_test(request: Request, body: LabBooking):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database missing.")
    try:
        supabase.table("lab_bookings").insert({
            "patient_id": body.patient_id,
            "test_name": body.test_name,
            "status": "scheduled"
        }).execute()
        return {"status": "success", "message": f"{body.test_name} booked."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Booking failed: {str(e)}")

# ==========================================
# --- TELEMEDICINE / CONSULTATIONS ROUTE ---
# ==========================================
@app.post("/api/consultations/create-room")
@limiter.limit("5/minute")
async def create_video_consultation(
    request: Request,
    body: CheckoutConfirmation,
    user_payload: dict = Depends(verify_supabase_token)
):
    if not DAILY_API_KEY:
        raise HTTPException(status_code=500, detail="Daily.co API key not configured on the server.")
    if not supabase:
        raise HTTPException(status_code=500, detail="Supabase environment variables missing on the server.")

    if user_payload.get("sub") != body.patient_id:
        raise HTTPException(status_code=403, detail="Unauthorized: User ID mismatch.")

    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {DAILY_API_KEY}"
    }

    async with httpx.AsyncClient() as client:
        room_resp = await client.post("https://api.daily.co/v1/rooms", headers=headers, json={
            "properties": {
                "exp": int(time.time()) + 7200, 
                "enable_chat": True,
                "enable_screenshare": True,
                "start_audio_off": True,
                "start_video_off": True,
                "eject_at_room_exp": True
            }
        })
        
        if room_resp.status_code != 200:
            raise HTTPException(status_code=room_resp.status_code, detail=f"Video provider error: {room_resp.text}")
            
        room_name = room_resp.json().get("name")
        room_url = room_resp.json().get("url")

        token_res = await client.post("https://api.daily.co/v1/meeting-tokens", headers=headers, json={
            "properties": {
                "room_name": room_name,
                "is_owner": False,
                "exp": int(time.time()) + 7200
            }
        })
        
        patient_token = token_res.json().get("token") if token_res.status_code == 200 else None

    try:
        db_response = supabase.table("video_sessions").insert({
            "appointment_id": body.appointment_id,
            "doctor_id": body.doctor_id,
            "patient_id": body.patient_id,
            "meeting_url": room_url,
            "status": "scheduled"
        }).execute()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database logging failed: {str(e)}")

    return {
        "status": "success",
        "message": "Secure tokenized video room provisioned.",
        "room_url": room_url,
        "patient_token": patient_token,
        "session_details": db_response.data[0] if db_response.data else None
    }


from pydantic import BaseModel
from fastapi import APIRouter, HTTPException, Request, Depends

# Request model for reviewing a doctor application
class DoctorReviewRequest(BaseModel):
    action: str  # Must be either 'approved' or 'rejected'

# ==========================================
# --- ADMIN: FETCH PENDING DOCTOR APPLICATIONS ---
# ==========================================
@app.get("/api/admin/doctor-applications/pending")
@limiter.limit("30/minute")
async def get_pending_doctor_applications(request: Request):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database configuration missing.")
    
    try:
        response = supabase.table("doctor_applications").select("*").eq("status", "pending_verification").order("created_at", desc=True).execute()
        return response.data if response.data else []
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch applications: {str(e)}")

# ==========================================
# --- ADMIN: REVIEW & APPROVE/REJECT DOCTOR ---
# ==========================================
@app.post("/api/admin/doctor-applications/{application_id}/review")
@limiter.limit("20/minute")
async def review_doctor_application(request: Request, application_id: str, body: DoctorReviewRequest):
    if not supabase:
        raise HTTPException(status_code=500, detail="Database configuration missing.")
    
    action = body.action.lower()
    if action not in ["approved", "rejected"]:
        raise HTTPException(status_code=400, detail="Invalid action. Must be 'approved' or 'rejected'.")

    try:
        # 1. Fetch the application details
        app_res = supabase.table("doctor_applications").select("*").eq("id", application_id).maybeSingle()
        if not app_res.data:
            raise HTTPException(status_code=404, detail="Doctor application not found.")
        
        applicant = app_res.data

        # 2. Update the application status in doctor_applications table
        update_res = supabase.table("doctor_applications").update({"status": action}).eq("id", application_id).execute()
        
        # 3. If approved, add/upsert the doctor into the main active 'doctors' table
        if action == "approved":
            doctor_payload = {
                "name": applicant.get("full_name"),
                "email": applicant.get("email"),
                "phone": applicant.get("phone"),
                "medical_license": applicant.get("medical_license"),
                "specialty": applicant.get("specialty"),
                "hospital": applicant.get("hospital"),
                "is_verified": True,
                "is_active": True
            }
            
            # Insert into main doctors table
            doc_insert_res = supabase.table("doctors").upsert(doctor_payload, on_conflict="email").execute()
            if not doc_insert_res.data:
                raise HTTPException(status_code=500, detail="Failed to publish doctor to active directory.")

        return {
            "status": "success",
            "message": f"Doctor application successfully {action}.",
            "applicant_email": applicant.get("email")
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Review process failed: {str(e)}")

from fastapi import Query

@app.get("/api/labs/bookings")
def get_lab_bookings(patient_email: str = Query(...)):
    # If using a Supabase table, e.g. lab_bookings:
    # res = supabase.table("lab_bookings").select("*").eq("patient_email", patient_email).order("created_at", desc=True).execute()
    # return {"data": res.data or []}

    # Or if storing in an in-memory list/dict in main.py:
    matching = [
        b for b in lab_bookings_store
        if b.get("patient_email", "").lower() == patient_email.lower()
    ]
    return {"data": matching}
# ==========================================
# --- SENTRY DEBUG / TESTING ROUTE ---
# ==========================================
@app.get("/sentry-debug")
async def trigger_error():
    division_by_zero = 1 / 0