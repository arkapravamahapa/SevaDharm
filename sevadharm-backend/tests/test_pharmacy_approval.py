import pytest
from fastapi.testclient import TestClient

import main
from app import pharmacy_access
from app.routers import pharmacy


class FakeResponse:
    def __init__(self, data):
        self.data = data


class FakeQuery:
    def __init__(self, database, table):
        self.database = database
        self.table = table
        self.operation = "select"
        self.filters = {}
        self.payload = None

    def select(self, *_):
        self.operation = "select"
        return self

    def eq(self, column, value):
        self.filters[column] = value
        return self

    def order(self, column, desc=False):
        self.database.order_args = (column, desc)
        return self

    def limit(self, *_):
        return self

    def insert(self, payload):
        self.operation = "insert"
        self.payload = payload
        return self

    def update(self, payload):
        self.operation = "update"
        self.payload = payload
        return self

    def execute(self):
        rows = self.database.pharmacies
        matching = [
            row for row in rows
            if all(row.get(column) == value for column, value in self.filters.items())
        ]
        if self.table != "pharmacies":
            return FakeResponse([])
        if self.operation == "insert":
            row = {**self.payload, "id": f"pharmacy-{len(rows) + 1}"}
            rows.append(row)
            return FakeResponse([dict(row)])
        if self.operation == "update":
            for row in matching:
                row.update(self.payload)
            return FakeResponse([dict(row) for row in matching])
        return FakeResponse([dict(row) for row in matching])


class FakeDatabase:
    def __init__(self):
        self.pharmacies = []
        self.order_args = None

    def table(self, name):
        return FakeQuery(self, name)


@pytest.fixture
def client(monkeypatch):
    database = FakeDatabase()
    monkeypatch.setattr(pharmacy, "get_supabase_client", lambda: database)
    monkeypatch.setattr(pharmacy_access, "get_supabase_client", lambda: database)
    return TestClient(main.app), database


def test_pharmacy_application_and_admin_review_flow(client):
    test_client, database = client
    application = {
        "name": "Community Pharmacy",
        "owner_name": "Owner",
        "phone": "1234567890",
        "email": "owner@example.com",
        "city": "Pune",
        "state": "Maharashtra",
        "address": "1 Main Street",
        "drug_license_no": "DL-123",
        "gst_no": "GST-123",
        "owner_user_id": "user-123",
        "verification_status": "approved",
    }

    registered = test_client.post("/api/pharmacy/register", json=application)
    assert registered.status_code == 200
    assert registered.json() == {
        "pharmacy_id": "pharmacy-1",
        "verification_status": "pending",
    }
    assert database.pharmacies[0]["verification_status"] == "pending"

    pending = test_client.get("/api/admin/pharmacies/pending")
    assert pending.status_code == 200
    assert [row["id"] for row in pending.json()] == ["pharmacy-1"]
    assert database.order_args == ("created_at", False)

    reviewed = test_client.post(
        "/api/admin/pharmacies/pharmacy-1/review",
        json={"decision": "approved", "reviewed_by": "admin-123"},
    )
    assert reviewed.status_code == 200
    assert database.pharmacies[0]["verification_status"] == "approved"
    assert database.pharmacies[0]["reviewed_by"] == "admin-123"
    assert database.pharmacies[0]["reviewed_at"]


def test_pharmacy_review_requires_rejection_reason_and_returns_404(client):
    test_client, _ = client
    missing_reason = test_client.post(
        "/api/admin/pharmacies/missing/review",
        json={"decision": "rejected", "reviewed_by": "admin-123"},
    )
    assert missing_reason.status_code == 400

    missing_pharmacy = test_client.post(
        "/api/admin/pharmacies/missing/review",
        json={
            "decision": "approved",
            "reviewed_by": "admin-123",
        },
    )
    assert missing_pharmacy.status_code == 404


def test_operational_pharmacy_routes_require_approval(client):
    test_client, database = client
    database.pharmacies.append(
        {"id": "pharmacy-1", "verification_status": "pending"}
    )

    dashboard = test_client.get(
        "/api/pharmacy/dashboard", params={"pharmacy_id": "pharmacy-1"}
    )
    assert dashboard.status_code == 403

    otp = test_client.post(
        "/api/pharmacy/doctors/request-otp",
        json={"pharmacy_id": "pharmacy-1", "doctor_id": "doctor-1"},
    )
    assert otp.status_code == 403

    missing = test_client.get(
        "/api/pharmacy/dashboard", params={"pharmacy_id": "missing"}
    )
    assert missing.status_code == 404
