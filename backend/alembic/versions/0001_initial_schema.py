"""Initial PostgreSQL schema for AI Hotel Concierge

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-07 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("full_name", sa.String(150), nullable=False),
        sa.Column("role", sa.String(20), nullable=False, server_default="guest"),
        sa.Column("staff_department", sa.String(100), server_default=""),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "hotel_rooms",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("room_number", sa.String(20), nullable=False, unique=True),
        sa.Column("room_type", sa.String(100), nullable=False),
        sa.Column("floor", sa.Integer(), nullable=False),
        sa.Column("rate_per_night", sa.Float(), nullable=False),
        sa.Column("status", sa.String(30), nullable=False, server_default="Available"),
        sa.Column("amenities_json", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "guests",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False),
        sa.Column("room_id", sa.Integer(), sa.ForeignKey("hotel_rooms.id", ondelete="SET NULL"), nullable=True),
        sa.Column("phone", sa.String(50), server_default=""),
        sa.Column("nationality", sa.String(80), server_default=""),
        sa.Column("check_in_date", sa.String(20), nullable=False),
        sa.Column("check_out_date", sa.String(20), nullable=False),
        sa.Column("loyalty_tier", sa.String(40), server_default="Signature"),
        sa.Column("preferences", sa.Text(), server_default=""),
        sa.Column("vip_notes", sa.Text(), server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "service_categories",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(60), nullable=False, unique=True),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("sla_minutes", sa.Integer(), nullable=False, server_default="20"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "service_requests",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("guest_id", sa.Integer(), sa.ForeignKey("guests.id", ondelete="CASCADE"), nullable=False),
        sa.Column("room_number", sa.String(20), nullable=False),
        sa.Column("category_id", sa.Integer(), sa.ForeignKey("service_categories.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("category_name", sa.String(100), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("priority", sa.String(20), nullable=False, server_default="Normal"),
        sa.Column("status", sa.String(20), nullable=False, server_default="Pending"),
        sa.Column("assigned_staff", sa.String(120), server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "hotel_services",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("service_type", sa.String(50), nullable=False),
        sa.Column("name", sa.String(150), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("price", sa.Float(), nullable=False, server_default="0"),
        sa.Column("duration_minutes", sa.Integer(), nullable=False, server_default="60"),
        sa.Column("capacity_per_slot", sa.Integer(), nullable=False, server_default="10"),
        sa.Column("operating_hours", sa.String(80), server_default="08:00 - 22:00"),
        sa.Column("location", sa.String(120), server_default=""),
        sa.Column("is_available", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "bookings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("guest_id", sa.Integer(), sa.ForeignKey("guests.id", ondelete="CASCADE"), nullable=False),
        sa.Column("hotel_service_id", sa.Integer(), sa.ForeignKey("hotel_services.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("booking_type", sa.String(50), nullable=False),
        sa.Column("service_name", sa.String(150), nullable=False),
        sa.Column("booking_date", sa.String(20), nullable=False),
        sa.Column("booking_time", sa.String(20), nullable=False),
        sa.Column("party_size", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("special_requests", sa.Text(), server_default=""),
        sa.Column("total_amount", sa.Float(), nullable=False, server_default="0"),
        sa.Column("confirmation_code", sa.String(30), nullable=False, unique=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="Confirmed"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "local_recommendations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(150), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("category", sa.String(50), nullable=False),
        sa.Column("location", sa.String(200), nullable=False),
        sa.Column("distance_from_hotel", sa.String(80), nullable=False),
        sa.Column("opening_hours", sa.String(80), nullable=False),
        sa.Column("rating", sa.Float(), nullable=False, server_default="4.5"),
        sa.Column("contact_info", sa.String(120), nullable=False),
        sa.Column("image_url", sa.String(255), server_default=""),
        sa.Column("is_featured", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "chatbot_conversations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("guest_id", sa.Integer(), sa.ForeignKey("guests.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(150), server_default="Concierge Conversation"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "chatbot_messages",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("conversation_id", sa.Integer(), sa.ForeignKey("chatbot_conversations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sender", sa.String(20), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("action_type", sa.String(60), server_default=""),
        sa.Column("action_payload", sa.Text(), server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "feedback",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("guest_id", sa.Integer(), sa.ForeignKey("guests.id", ondelete="CASCADE"), nullable=False),
        sa.Column("rating", sa.Integer(), nullable=False),
        sa.Column("category", sa.String(60), nullable=False, server_default="Overall Stay"),
        sa.Column("comment", sa.Text(), nullable=False),
        sa.Column("staff_response", sa.Text(), server_default=""),
        sa.Column("status", sa.String(20), nullable=False, server_default="Open"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    for tbl in [
        "feedback",
        "chatbot_messages",
        "chatbot_conversations",
        "local_recommendations",
        "bookings",
        "hotel_services",
        "service_requests",
        "service_categories",
        "guests",
        "hotel_rooms",
        "users",
    ]:
        op.drop_table(tbl)
