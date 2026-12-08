from sqlalchemy import func
from sqlalchemy.orm import Session
from ..models.models import Booking, ServiceRequest


def get_booked_capacity(
    db: Session, hotel_service_id: int, booking_date: str, booking_time: str
) -> int:
    return int(
        db.query(func.coalesce(func.sum(Booking.party_size), 0))
        .filter(
            Booking.hotel_service_id == hotel_service_id,
            Booking.booking_date == booking_date,
            Booking.booking_time == booking_time,
            Booking.status != "Cancelled",
        )
        .scalar()
        or 0
    )


def list_guest_requests(db: Session, guest_id: int) -> list[ServiceRequest]:
    return (
        db.query(ServiceRequest)
        .filter(ServiceRequest.guest_id == guest_id)
        .order_by(ServiceRequest.id.desc())
        .all()
    )
