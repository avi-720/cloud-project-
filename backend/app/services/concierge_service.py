from typing import Optional
from openai import OpenAI
from sqlalchemy.orm import Session
from ..core.config import settings
from ..models.models import Guest, LocalRecommendation, ServiceCategory, ServiceRequest


def generate_ai_concierge_reply(
    db: Session,
    guest: Guest,
    user_message: str,
    history: list[dict],
) -> tuple[str, str]:
    """Context-aware hotel concierge service with OpenAI-compatible client and rule-based fallback."""
    lower = user_message.lower()

    if settings.OPENAI_API_KEY:
        try:
            client = OpenAI(api_key=settings.OPENAI_API_KEY)
            system_prompt = (
                f"You are the 24/7 AI Concierge at The Aurelia Grand. "
                f"Guest room: {guest.room.room_number if guest.room else 'Suite'}. "
                f"Check-in: {guest.check_in_date}, Check-out: {guest.check_out_date}. "
                f"Assist with service requests, dining/spa/transfer bookings, and local recommendations."
            )
            messages = [{"role": "system", "content": system_prompt}] + history[-10:] + [
                {"role": "user", "content": user_message}
            ]
            completion = client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                messages=messages,
            )
            reply = completion.choices[0].message.content or ""
            if reply.strip():
                return reply.strip(), "openai"
        except Exception:
            pass

    # Deterministic rule-based hospitality fallback
    if "breakfast" in lower:
        return (
            "Breakfast is served daily from 06:30 to 10:30 in The Conservatory Salon (Level 2).",
            "hotel_info",
        )
    if "towel" in lower or "clean" in lower or "laundry" in lower:
        cat = db.query(ServiceCategory).first()
        if cat:
            req = ServiceRequest(
                guest_id=guest.id,
                room_number=guest.room.room_number if guest.room else "408",
                category_id=cat.id,
                category_name=cat.name,
                description=user_message,
                priority="Normal",
                status="Pending",
            )
            db.add(req)
            db.commit()
            db.refresh(req)
            return (
                f"I have logged your {cat.name} request (#{req.id}) for Room {req.room_number}.",
                "service_request_created",
            )
    if "mall" in lower or "restaurant" in lower or "attraction" in lower:
        recs = db.query(LocalRecommendation).limit(3).all()
        summary = ", ".join([f"{r.name} ({r.distance_from_hotel})" for r in recs])
        return (
            f"Recommended nearby destinations: {summary}." if summary else "Please explore the Local Guide tab.",
            "recommendations_fetched",
        )

    return (
        "Thank you for contacting The Aurelia Grand Concierge. How may I assist with housekeeping, reservations, or local directions?",
        "rule_based_fallback",
    )
