import os
import pytest
from fastapi.testclient import TestClient

os.environ["DATABASE_URL"] = "sqlite:///./test_concierge.db"

from app.main import app  # noqa: E402
from app.core.database import Base, SessionLocal, engine  # noqa: E402
from app.models.models import HotelRoom, HotelService, ServiceCategory  # noqa: E402


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    db.add(HotelRoom(room_number="408", room_type="Harbor View Suite", floor=4, rate_per_night=580))
    db.add(ServiceCategory(slug="extra-towels", name="Extra Towels", description="Fresh cotton towels", sla_minutes=10))
    db.add(
        HotelService(
            service_type="Restaurant",
            name="Lumen Waterfront Bistro",
            description="Coastal fine dining",
            price=95,
            capacity_per_slot=4,
        )
    )
    db.commit()
    db.close()

    with TestClient(app) as c:
        yield c

    if os.path.exists("./test_concierge.db"):
        os.remove("./test_concierge.db")


def test_guest_auth_and_service_request_workflow(client: TestClient):
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Elena Vance",
            "email": "elena.test@example.com",
            "password": "StrongPassword123",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "elena.test@example.com"

    req = client.post(
        "/api/requests",
        headers=headers,
        json={"category_id": 1, "description": "Two extra bath towels", "priority": "Normal"},
    )
    assert req.status_code == 201
    req_id = req.json()["id"]

    cancel = client.put(f"/api/requests/{req_id}/cancel", headers=headers)
    assert cancel.status_code == 200
    assert cancel.json()["status"] == "Cancelled"


def test_booking_capacity_validation(client: TestClient):
    login = client.post(
        "/api/auth/login",
        json={"email": "elena.test@example.com", "password": "StrongPassword123"},
    )
    token = login.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    ok = client.post(
        "/api/bookings",
        headers=headers,
        json={
            "hotel_service_id": 1,
            "booking_date": "2026-12-20",
            "booking_time": "19:30",
            "party_size": 3,
        },
    )
    assert ok.status_code == 201
    assert ok.json()["confirmation_code"].startswith("AUR-")

    overflow = client.post(
        "/api/bookings",
        headers=headers,
        json={
            "hotel_service_id": 1,
            "booking_date": "2026-12-20",
            "booking_time": "19:30",
            "party_size": 2,
        },
    )
    assert overflow.status_code == 409
