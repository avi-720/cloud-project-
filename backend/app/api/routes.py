import secrets
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func
from sqlalchemy.orm import Session
from ..core.database import get_db
from ..core.security import (
    create_access_token,
    decode_access_token,
    get_password_hash,
    verify_password,
)
from ..models.models import (
    Booking,
    ChatbotConversation,
    ChatbotMessage,
    Guest,
    HotelRoom,
    HotelService,
    LocalRecommendation,
    ServiceCategory,
    ServiceRequest,
    User,
)
from ..schemas.schemas import (
    BookingCreate,
    ChatRequest,
    GuestRegisterRequest,
    LoginRequest,
    RecommendationCreate,
    ServiceRequestCreate,
    ServiceRequestStatusUpdate,
)
from ..services.concierge_service import generate_ai_concierge_reply

router = APIRouter(prefix="/api")
bearer_scheme = HTTPBearer()


def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    payload = decode_access_token(creds.credentials)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    user = db.query(User).filter(User.id == int(payload["sub"]), User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role not in ("admin", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Staff or admin role required")
    return user


@router.get("/health")
def health():
    return {"status": "ok", "backend": "fastapi"}


@router.post("/auth/register", status_code=201)
def register(payload: GuestRegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(status_code=409, detail="Email already registered")

    room = (
        db.query(HotelRoom).filter(HotelRoom.id == payload.room_id).first()
        if payload.room_id
        else db.query(HotelRoom).filter(HotelRoom.status == "Available").first()
    )
    user = User(
        email=payload.email.lower(),
        password_hash=get_password_hash(payload.password),
        full_name=payload.full_name.strip(),
        role="guest",
    )
    db.add(user)
    db.flush()

    guest = Guest(
        user_id=user.id,
        room_id=room.id if room else None,
        phone=payload.phone,
        nationality=payload.nationality,
        check_in_date=payload.check_in_date,
        check_out_date=payload.check_out_date,
        preferences=payload.preferences,
    )
    db.add(guest)
    if room:
        room.status = "Occupied"
    db.commit()
    db.refresh(user)
    db.refresh(guest)

    token = create_access_token({"sub": str(user.id), "role": user.role, "guest_id": guest.id})
    return {"token": token, "user": {"id": user.id, "email": user.email, "full_name": user.full_name, "role": user.role}}


@router.post("/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    guest_id = user.guest_profile.id if user.guest_profile else None
    token = create_access_token({"sub": str(user.id), "role": user.role, "guest_id": guest_id})
    return {"token": token, "user": {"id": user.id, "email": user.email, "full_name": user.full_name, "role": user.role}}


@router.get("/auth/me")
def me(user: User = Depends(get_current_user)):
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "guest_id": user.guest_profile.id if user.guest_profile else None,
    }


@router.get("/guest/dashboard")
def guest_dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.guest_profile:
        raise HTTPException(status_code=403, detail="Guest profile required")
    gid = user.guest_profile.id
    active_requests = db.query(ServiceRequest).filter(ServiceRequest.guest_id == gid).all()
    bookings = db.query(Booking).filter(Booking.guest_id == gid).all()
    return {
        "guest": {"id": gid, "full_name": user.full_name, "check_in_date": user.guest_profile.check_in_date},
        "active_requests": active_requests,
        "bookings": bookings,
    }


@router.post("/requests", status_code=201)
def create_request(payload: ServiceRequestCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.guest_profile:
        raise HTTPException(status_code=403, detail="Guest profile required")
    cat = db.query(ServiceCategory).filter(ServiceCategory.id == payload.category_id).first()
    if not cat:
        raise HTTPException(status_code=400, detail="Invalid service category")
    room_num = user.guest_profile.room.room_number if user.guest_profile.room else "408"
    req = ServiceRequest(
        guest_id=user.guest_profile.id,
        room_number=room_num,
        category_id=cat.id,
        category_name=cat.name,
        description=payload.description,
        priority=payload.priority,
        status="Pending",
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return req


@router.get("/requests")
def list_requests(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.guest_profile:
        raise HTTPException(status_code=403, detail="Guest profile required")
    return db.query(ServiceRequest).filter(ServiceRequest.guest_id == user.guest_profile.id).all()


@router.put("/requests/{request_id}/cancel")
def cancel_request(request_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.guest_profile:
        raise HTTPException(status_code=403, detail="Guest profile required")
    req = db.query(ServiceRequest).filter(
        ServiceRequest.id == request_id, ServiceRequest.guest_id == user.guest_profile.id
    ).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    req.status = "Cancelled"
    db.commit()
    db.refresh(req)
    return req


@router.post("/bookings", status_code=201)
def create_booking(payload: BookingCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.guest_profile:
        raise HTTPException(status_code=403, detail="Guest profile required")
    svc = db.query(HotelService).filter(HotelService.id == payload.hotel_service_id, HotelService.is_available.is_(True)).first()
    if not svc:
        raise HTTPException(status_code=400, detail="Service unavailable")

    booked = (
        db.query(func.coalesce(func.sum(Booking.party_size), 0))
        .filter(
            Booking.hotel_service_id == svc.id,
            Booking.booking_date == payload.booking_date,
            Booking.booking_time == payload.booking_time,
            Booking.status != "Cancelled",
        )
        .scalar()
    )
    if booked + payload.party_size > svc.capacity_per_slot:
        raise HTTPException(status_code=409, detail="Selected time slot is full")

    booking = Booking(
        guest_id=user.guest_profile.id,
        hotel_service_id=svc.id,
        booking_type=svc.service_type,
        service_name=svc.name,
        booking_date=payload.booking_date,
        booking_time=payload.booking_time,
        party_size=payload.party_size,
        special_requests=payload.special_requests,
        total_amount=svc.price * payload.party_size,
        confirmation_code=f"AUR-{secrets.token_hex(3).upper()}",
        status="Confirmed",
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking


@router.get("/bookings")
def list_bookings(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.guest_profile:
        raise HTTPException(status_code=403, detail="Guest profile required")
    return db.query(Booking).filter(Booking.guest_id == user.guest_profile.id).all()


@router.put("/bookings/{booking_id}/cancel")
def cancel_booking(booking_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.guest_profile:
        raise HTTPException(status_code=403, detail="Guest profile required")
    bk = db.query(Booking).filter(
        Booking.id == booking_id, Booking.guest_id == user.guest_profile.id
    ).first()
    if not bk:
        raise HTTPException(status_code=404, detail="Booking not found")
    bk.status = "Cancelled"
    db.commit()
    db.refresh(bk)
    return bk


@router.get("/recommendations")
def list_recommendations(category: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(LocalRecommendation)
    if category and category != "All":
        query = query.filter(LocalRecommendation.category == category)
    return query.all()


@router.post("/chat")
def chat(payload: ChatRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.guest_profile:
        raise HTTPException(status_code=403, detail="Guest profile required")
    conv = db.query(ChatbotConversation).filter(ChatbotConversation.guest_id == user.guest_profile.id).first()
    if not conv:
        conv = ChatbotConversation(guest_id=user.guest_profile.id, title="Stay Concierge")
        db.add(conv)
        db.commit()
        db.refresh(conv)

    history_rows = db.query(ChatbotMessage).filter(ChatbotMessage.conversation_id == conv.id).all()
    history = [{"role": "user" if m.sender == "guest" else "assistant", "content": m.content} for m in history_rows]

    guest_msg = ChatbotMessage(conversation_id=conv.id, sender="guest", content=payload.message)
    db.add(guest_msg)
    reply_text, action_type = generate_ai_concierge_reply(db, user.guest_profile, payload.message, history)
    bot_msg = ChatbotMessage(
        conversation_id=conv.id, sender="assistant", content=reply_text, action_type=action_type
    )
    db.add(bot_msg)
    db.commit()
    return {"reply": reply_text, "action_type": action_type}


@router.get("/admin/dashboard")
def admin_dashboard(_admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return {
        "total_guests": db.query(Guest).count(),
        "active_requests": db.query(ServiceRequest).filter(ServiceRequest.status.in_(["Pending", "Accepted", "In Progress"])).count(),
        "completed_requests": db.query(ServiceRequest).filter(ServiceRequest.status == "Completed").count(),
        "pending_bookings": db.query(Booking).filter(Booking.status.in_(["Pending", "Confirmed"])).count(),
    }


@router.put("/admin/requests/{request_id}/status")
def admin_update_request_status(
    request_id: int,
    payload: ServiceRequestStatusUpdate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    req = db.query(ServiceRequest).filter(ServiceRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Service request not found")
    req.status = payload.status
    if payload.assigned_staff is not None:
        req.assigned_staff = payload.assigned_staff
    db.commit()
    db.refresh(req)
    return req


@router.post("/admin/recommendations", status_code=201)
def admin_create_recommendation(
    payload: RecommendationCreate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rec = LocalRecommendation(**payload.model_dump())
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return rec
