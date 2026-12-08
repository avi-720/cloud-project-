from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship
from ..core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(150), nullable=False)
    role = Column(String(20), nullable=False, default="guest", index=True)
    staff_department = Column(String(100), default="")
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    guest_profile = relationship("Guest", back_populates="user", uselist=False, cascade="all, delete-orphan")


class HotelRoom(Base):
    __tablename__ = "hotel_rooms"

    id = Column(Integer, primary_key=True, index=True)
    room_number = Column(String(20), unique=True, nullable=False, index=True)
    room_type = Column(String(100), nullable=False)
    floor = Column(Integer, nullable=False)
    rate_per_night = Column(Float, nullable=False)
    status = Column(String(30), nullable=False, default="Available")
    amenities_json = Column(Text, default="[]", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    guests = relationship("Guest", back_populates="room")


class Guest(Base):
    __tablename__ = "guests"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    room_id = Column(Integer, ForeignKey("hotel_rooms.id", ondelete="SET NULL"), nullable=True)
    phone = Column(String(50), default="")
    nationality = Column(String(80), default="")
    check_in_date = Column(String(20), nullable=False)
    check_out_date = Column(String(20), nullable=False)
    loyalty_tier = Column(String(40), default="Signature")
    preferences = Column(Text, default="")
    vip_notes = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="guest_profile")
    room = relationship("HotelRoom", back_populates="guests")
    service_requests = relationship("ServiceRequest", back_populates="guest", cascade="all, delete-orphan")
    bookings = relationship("Booking", back_populates="guest", cascade="all, delete-orphan")
    conversations = relationship("ChatbotConversation", back_populates="guest", cascade="all, delete-orphan")
    feedback_items = relationship("Feedback", back_populates="guest", cascade="all, delete-orphan")


class ServiceCategory(Base):
    __tablename__ = "service_categories"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String(60), unique=True, nullable=False)
    name = Column(String(100), nullable=False)
    description = Column(Text, nullable=False)
    sla_minutes = Column(Integer, default=20, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    requests = relationship("ServiceRequest", back_populates="category")


class ServiceRequest(Base):
    __tablename__ = "service_requests"

    id = Column(Integer, primary_key=True, index=True)
    guest_id = Column(Integer, ForeignKey("guests.id", ondelete="CASCADE"), nullable=False, index=True)
    room_number = Column(String(20), nullable=False)
    category_id = Column(Integer, ForeignKey("service_categories.id", ondelete="RESTRICT"), nullable=False)
    category_name = Column(String(100), nullable=False)
    description = Column(Text, nullable=False)
    priority = Column(String(20), default="Normal", nullable=False)
    status = Column(String(20), default="Pending", nullable=False, index=True)
    assigned_staff = Column(String(120), default="")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    guest = relationship("Guest", back_populates="service_requests")
    category = relationship("ServiceCategory", back_populates="requests")


class HotelService(Base):
    __tablename__ = "hotel_services"

    id = Column(Integer, primary_key=True, index=True)
    service_type = Column(String(50), nullable=False)
    name = Column(String(150), nullable=False)
    description = Column(Text, nullable=False)
    price = Column(Float, default=0.0, nullable=False)
    duration_minutes = Column(Integer, default=60, nullable=False)
    capacity_per_slot = Column(Integer, default=10, nullable=False)
    operating_hours = Column(String(80), default="08:00 - 22:00")
    location = Column(String(120), default="")
    is_available = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    bookings = relationship("Booking", back_populates="hotel_service")


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)
    guest_id = Column(Integer, ForeignKey("guests.id", ondelete="CASCADE"), nullable=False, index=True)
    hotel_service_id = Column(Integer, ForeignKey("hotel_services.id", ondelete="RESTRICT"), nullable=False)
    booking_type = Column(String(50), nullable=False)
    service_name = Column(String(150), nullable=False)
    booking_date = Column(String(20), nullable=False, index=True)
    booking_time = Column(String(20), nullable=False)
    party_size = Column(Integer, default=1, nullable=False)
    special_requests = Column(Text, default="")
    total_amount = Column(Float, default=0.0, nullable=False)
    confirmation_code = Column(String(30), unique=True, nullable=False, index=True)
    status = Column(String(20), default="Confirmed", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    guest = relationship("Guest", back_populates="bookings")
    hotel_service = relationship("HotelService", back_populates="bookings")


class LocalRecommendation(Base):
    __tablename__ = "local_recommendations"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(50), nullable=False, index=True)
    location = Column(String(200), nullable=False)
    distance_from_hotel = Column(String(80), nullable=False)
    opening_hours = Column(String(80), nullable=False)
    rating = Column(Float, default=4.5, nullable=False)
    contact_info = Column(String(120), nullable=False)
    image_url = Column(String(255), default="")
    is_featured = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class ChatbotConversation(Base):
    __tablename__ = "chatbot_conversations"

    id = Column(Integer, primary_key=True, index=True)
    guest_id = Column(Integer, ForeignKey("guests.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(150), default="Concierge Conversation")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    guest = relationship("Guest", back_populates="conversations")
    messages = relationship("ChatbotMessage", back_populates="conversation", cascade="all, delete-orphan")


class ChatbotMessage(Base):
    __tablename__ = "chatbot_messages"

    id = Column(Integer, primary_key=True, index=True)
    conversation_id = Column(Integer, ForeignKey("chatbot_conversations.id", ondelete="CASCADE"), nullable=False, index=True)
    sender = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    action_type = Column(String(60), default="")
    action_payload = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    conversation = relationship("ChatbotConversation", back_populates="messages")


class Feedback(Base):
    __tablename__ = "feedback"

    id = Column(Integer, primary_key=True, index=True)
    guest_id = Column(Integer, ForeignKey("guests.id", ondelete="CASCADE"), nullable=False, index=True)
    rating = Column(Integer, nullable=False)
    category = Column(String(60), default="Overall Stay", nullable=False)
    comment = Column(Text, nullable=False)
    staff_response = Column(Text, default="")
    status = Column(String(20), default="Open", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    guest = relationship("Guest", back_populates="feedback_items")
