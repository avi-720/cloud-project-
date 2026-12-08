# REST API Documentation

Base URL: `/api`

## Authentication
- `POST /api/auth/register` — Register a new guest account and assign a suite.
- `POST /api/auth/login` — Authenticate guest or staff and return Bearer JWT.
- `GET /api/auth/me` — Retrieve authenticated user and guest profile.
- `GET /api/auth/admin-status` — Check whether an admin account has been claimed.
- `POST /api/auth/admin-claim` — One-time initial admin setup when no passcode is configured.
- `POST /api/auth/admin-login` — Staff/Admin sign in.

## Guest Portal
- `GET /api/guest/dashboard` — Guest profile, active requests, upcoming bookings, hotel hours, and featured places.
- `GET /api/guest/profile` / `PUT /api/guest/profile` — View or update guest contact info and preferences.
- `GET /api/guest/feedback` / `POST /api/guest/feedback` — Submit and view stay ratings and staff replies.

## Service Requests
- `GET /api/service-categories` — List available request categories and SLAs.
- `POST /api/requests` — Create a new service request for the guest's room.
- `GET /api/requests` — List guest's requests (supports `?status=`).
- `GET /api/requests/{id}` — Get details of a specific request.
- `PUT /api/requests/{id}/cancel` — Cancel an open service request.

## Bookings & Services
- `GET /api/services` — List hotel services (supports `?date=YYYY-MM-DD&time=HH:MM` slot capacity checks).
- `POST /api/bookings` — Verify capacity and create a confirmed reservation with `AUR-*` code.
- `GET /api/bookings` / `GET /api/bookings/{id}` — List or view guest reservations.
- `PUT /api/bookings/{id}/cancel` — Cancel an upcoming reservation.

## Local Recommendations
- `GET /api/recommendations` — Filter by `?category=` and `?q=`.
- `GET /api/recommendations/{id}` — Retrieve venue details.

## AI Concierge
- `POST /api/chat` — Send message to the context-aware AI Concierge (rate-limited).
- `GET /api/chat/history` — Retrieve conversation transcript.

## Admin Operations (Admin/Staff JWT Required)
- `GET /api/admin/dashboard` — Operational KPIs, category metrics, and recent activity.
- `GET /api/admin/guests` / `PUT /api/admin/guests/{id}` — Manage guest room assignments and loyalty tiers.
- `GET /api/admin/requests` / `PUT /api/admin/requests/{id}/status` — Update request status and staff assignment.
- `GET /api/admin/bookings` / `PUT /api/admin/bookings/{id}/status` — Manage booking statuses.
- `GET/POST/PUT/DELETE /api/admin/recommendations` — Curate local guide entries.
- `GET/POST/PUT /api/admin/services` — Manage bookable hotel amenities.
- `PUT /api/admin/hotel-info` — Update hotel hours, Wi-Fi, and contact details.
- `GET/POST /api/admin/staff` — Manage hotel staff accounts.
- `GET/PUT /api/admin/feedback` — Respond to guest reviews.
