from fastapi import APIRouter, HTTPException, Depends
from app.schemas import TriageRequest
from dependencies import verify_supabase_token

router = APIRouter(
    tags=["Triage"]
)

@router.post("/api/triage")
async def analyze_symptoms(
    request: TriageRequest,
    user_payload: dict = Depends(verify_supabase_token)
):
    try:
        symptoms_text = " ".join(request.symptoms).lower()
        
        specialty = "General Physician"
        urgency = "Standard"
        advice = "Monitor symptoms and stay hydrated. Consult a doctor if condition worsens."

        if "chest pain" in symptoms_text or "shortness of breath" in symptoms_text:
            specialty = "Cardiologist"
            urgency = "CRITICAL"
            advice = "Immediate medical attention required. Please seek emergency care or call 108."
        elif "headache" in symptoms_text and "fever" in symptoms_text:
            specialty = "Neurologist"
            urgency = "High"
            advice = "High fever combined with severe headache requires professional neurological screening."
        elif "stomach" in symptoms_text or "nausea" in symptoms_text or "vomiting" in symptoms_text:
            specialty = "Gastroenterologist"
        elif "bone" in symptoms_text or "joint" in symptoms_text or "muscle" in symptoms_text:
            specialty = "Orthopedist"
        elif "skin" in symptoms_text or "rash" in symptoms_text or "itch" in symptoms_text:
            specialty = "Dermatologist"

        if request.pain_level >= 8 and urgency == "Standard":
            urgency = "High"
            advice = "Pain levels are severe. Schedule a consultation as soon as possible."

        return {
            "status": "success",
            "data": {
                "recommended_specialty": specialty,
                "urgency_level": urgency,
                "clinical_advice": advice,
                "analyzed_symptoms_count": len(request.symptoms)
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
