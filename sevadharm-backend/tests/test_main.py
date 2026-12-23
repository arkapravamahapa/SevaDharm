import asyncio

import pytest
from fastapi.testclient import TestClient
import main
from main import app

client = TestClient(app)

def test_health_check_endpoint():
    """Verify that the system health check route responds properly."""
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "success"

def test_sentry_debug_route():
    """Verify that unhandled exceptions correctly trigger a ZeroDivisionError for Sentry testing."""
    with pytest.raises(ZeroDivisionError):
        client.get("/sentry-debug")

def test_unauthorized_consultation_creation():
    """Ensure that room creation fails without a valid Bearer token."""
    payload = {
        "appointment_id": "test_apt_123",
        "doctor_id": "doc_456",
        "patient_id": "pat_789"
    }
    response = client.post("/api/consultations/create-room", json=payload)
    assert response.status_code in [401, 403]


def test_symptom_analysis_response_rejects_medications_and_inconsistent_urgency():
    response = {
        "severity": "Mild",
        "color": "success",
        "score": 10,
        "possibleCauses": ["Common cold"],
        "remedies": ["Rest and drink fluids"],
        "specialty": "General Medicine",
        "urgent": False,
    }
    assert main.SymptomAnalysisResponse(**response).urgent is False

    with pytest.raises(ValueError):
        main.SymptomAnalysisResponse(**{**response, "remedies": ["Take medication"]})
    with pytest.raises(ValueError):
        main.SymptomAnalysisResponse(**{**response, "urgent": True})


def test_symptom_analysis_retries_transient_gemini_errors(monkeypatch):
    calls = []

    class RetryModels:
        async def generate_content(self, model, contents, config):
            calls.append((model, contents, config))
            if len(calls) < 3:
                raise RuntimeError("503 UNAVAILABLE")
            return "generated"

    class RetryClient:
        class Aio:
            models = RetryModels()

        aio = Aio()

    async def no_wait(_):
        return None

    monkeypatch.setattr(main, "_get_gemini_client", RetryClient)
    monkeypatch.setattr(main.asyncio, "sleep", no_wait)

    result = asyncio.run(main._generate_symptom_analysis("test-model", "symptoms"))

    assert result == "generated"
    assert len(calls) == 3


def test_symptom_analysis_returns_503_after_gemini_remains_unavailable(monkeypatch):
    async def unavailable(*_):
        raise RuntimeError("503 UNAVAILABLE")

    monkeypatch.setattr(main, "GEMINI_API_KEY", "configured-for-test")
    monkeypatch.setenv("GEMINI_FALLBACK_MODEL", "")
    monkeypatch.setattr(main, "_generate_symptom_analysis", unavailable)

    response = client.post(
        "/api/ai/analyze-symptoms",
        json={"symptoms": "persistent cough"},
    )

    assert response.status_code == 503


def test_profile_update_preserves_public_fields_and_saves_biometric_snapshot(monkeypatch):
    patient_id = "patient-test-id"
    state = {
        "profile": {
            "id": patient_id,
            "full_name": "Existing Name",
            "website_only_field": "keep-me",
        },
        "biometrics": [{
            "patient_id": patient_id,
            "height_cm": 170,
            "weight_kg": 65,
            "smoking_habit": "Never",
        }],
        "snapshots": [],
    }

    class FakeResponse:
        def __init__(self, data):
            self.data = data

    class FakeQuery:
        def __init__(self, table):
            self.table_name = table
            self.operation = "select"
            self.payload = None
            self.filters = {}

        def select(self, *_):
            self.operation = "select"
            return self

        def eq(self, column, value):
            self.filters[column] = value
            return self

        def order(self, *_args, **_kwargs):
            return self

        def limit(self, *_):
            return self

        def upsert(self, payload, **_kwargs):
            self.operation = "upsert"
            self.payload = payload
            return self

        def insert(self, payload):
            self.operation = "insert"
            self.payload = payload
            return self

        def execute(self):
            if self.table_name == "profiles":
                if self.operation == "upsert":
                    state["profile"].update(self.payload)
                    return FakeResponse([dict(state["profile"])])
                return FakeResponse([dict(state["profile"])])
            if self.table_name == "patient_biometrics":
                if self.operation == "insert":
                    state["snapshots"].append(dict(self.payload))
                    state["biometrics"].append(dict(self.payload))
                    return FakeResponse([dict(self.payload)])
                return FakeResponse([dict(state["biometrics"][-1])])
            if self.table_name == "appointments":
                return FakeResponse([])
            raise AssertionError(f"Unexpected table: {self.table_name}")

    class FakeSupabase:
        def table(self, name):
            return FakeQuery(name)

    monkeypatch.setattr(main, "supabase", FakeSupabase())
    response = client.post(
        "/api/patient/profile/update",
        json={"patient_id": patient_id, "weight_kg": 70},
    )

    assert response.status_code == 200
    result = response.json()["profile"]
    assert result["website_only_field"] == "keep-me"
    assert result["bmi_category"] == "Normal Weight"
    assert state["snapshots"][0]["weight_kg"] == 70
    assert state["snapshots"][0]["smoking_habit"] == "Never"