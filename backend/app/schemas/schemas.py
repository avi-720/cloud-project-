from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class GuestRegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    phone: str = ""
    nationality: str = ""
    room_id: Optional[int] = None
    check_in_date: str = "2026-12-07"
    check_out_date: str = "2026-12-10"
    preferences: str = ""


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ServiceRequestCreate(BaseModel):
    category_id: int
    description: str = Field(min_length=3, max_length=1000)
    priority: str = Field(default="Normal", pattern="^(Low|Normal|High|Urgent)$")


class ServiceRequestStatusUpdate(BaseModel):
    status: str = Field(pattern="^(Pending|Accepted|In Progress|Completed|Cancelled)$")
    assigned_staff: Optional[str] = None


class BookingCreate(BaseModel):
    hotel_service_id: int
    booking_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    booking_time: str = Field(min_length=4, max_length=10)
    party_size: int = Field(default=1, ge=1, le=20)
    special_requests: str = ""


class RecommendationCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    description: str = Field(min_length=5)
    category: str
    location: str
    distance_from_hotel: str = "0.5 km"
    opening_hours: str = "09:00 - 21:00"
    rating: float = Field(default=4.5, ge=1.0, le=5.0)
    contact_info: str = ""
    is_featured: bool = False


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1200)
