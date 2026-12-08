# AI-Powered Hotel Concierge: Guest Requests, Bookings, and Local Recommendations

**Developer:** Niraj Kuwar  
**Domain:** Hospitality Technology  
**Repository:** `ai-hotel-concierge`

---

## Project Overview

The Aurelia Grand AI-Powered Hotel Concierge is a full-stack hospitality platform designed to streamline guest services, amenity reservations, local city discovery, and hotel staff operations. It combines a responsive React + TypeScript guest portal, a 24/7 context-aware AI concierge chatbot, and a role-protected staff administration console backed by relational persistence and containerized deployment tooling.

## Problem Statement

Hotel guests frequently wait on hold or queue at front desks for routine requests (extra towels, housekeeping, airport transfers, dining tables, or neighborhood advice), while hotel staff lack unified real-time visibility across requests, slot capacities, and guest preferences.

## Project Objectives

- Provide guests with a self-service portal for room requests, amenity bookings, and curated local recommendations.
- Deliver an intelligent 24/7 AI Concierge capable of understanding natural-language requests, maintaining conversation context, verifying backend slot availability, and dispatching confirmed tickets.
- Equip hotel staff with a dedicated operations dashboard to track KPIs, update request statuses, manage bookings, and curate local guides.
- Enforce secure authentication, role-based access control, rate limiting, and production-ready Docker/AWS deployment workflows.

## Key Features

- **Guest Portal:** Registration & login, stay dashboard, room & Wi-Fi details, service request tracking, reservation management, local guide explorer, profile editor, and feedback submission.
- **24/7 AI Concierge Chatbot:** Handles natural-language queries (*"I need extra towels"*, *"Book Lumen Bistro tonight"*, *"What time is breakfast?"*, *"Nearest shopping mall"*), executes verified backend tool calls, and includes deterministic rule-based fallbacks.
- **Service Requests:** Room cleaning, extra towels, room service, laundry, maintenance assistance, transportation, and wake-up calls with priority levels and lifecycle tracking (`Pending` → `Accepted` → `In Progress` → `Completed` / `Cancelled`).
- **Booking System:** Restaurant reservations, thermal spa treatments, airport transfers, poolside cabanas, boardrooms, and late checkout with capacity validation and `AUR-*` confirmation codes.
- **Local Recommendations:** Categorized guide covering Restaurants, Tourist Attractions, Shopping Malls, Transportation, Entertainment, and Emergency Services.
- **Admin Dashboard:** Real-time KPIs, guest directory management, request queue updates, booking status control, hotel information editor, staff management, and feedback responses.

## Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Vite, Lucide Icons
- **Runtime Full-Stack Server:** Node.js, Express, `node:sqlite`, `@google/genai` (`gemini-4-hydrogen`)
- **Production Python API:** Python 3.12, FastAPI, SQLAlchemy ORM, Alembic, PostgreSQL 16, OpenAI-compatible AI client
- **Security:** Salted password hashing (`scrypt` / `bcrypt`), HMAC-SHA256 JWT Bearer authentication, RBAC (`guest`, `staff`, `admin`), input validation, rate-limited chat endpoints
- **DevOps:** Docker, Docker Compose, Nginx reverse proxy, GitHub Actions CI/CD, AWS EC2/ECS + Amazon RDS ready

## System Architecture

```mermaid
flowchart LR
    Guest[Guest / Staff Browser] -->|HTTPS| Nginx[Nginx Reverse Proxy]
    Nginx -->|Static SPA| React[React + TypeScript + Tailwind]
    Nginx -->|/api/*| API[Express / FastAPI REST API]
    API --> Auth[JWT & RBAC Middleware]
    API --> AI[AI Concierge Engine + Tool Calls]
    AI -->|Function Calling| DB[(PostgreSQL / SQLite)]
    API --> DB
```

## Database Schema Overview

All 11 core relational tables are defined with primary keys, foreign keys, indexes, and timestamps (`docs/database-schema.md`):

`users` · `guests` · `hotel_rooms` · `service_categories` · `service_requests` · `hotel_services` · `bookings` · `local_recommendations` · `chatbot_conversations` · `chatbot_messages` · `feedback`

## API Documentation

Full endpoint specifications are documented in [`docs/api-documentation.md`](docs/api-documentation.md). Interactive OpenAPI docs for the FastAPI backend are served at `/api/docs`.

## Installation & Local Development

### Option 1: Full-Stack Node + Vite Development Server (Port 3000)

```bash
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:3000`.

### Option 2: Docker Compose (PostgreSQL + FastAPI + Nginx)

```bash
cp .env.example .env
docker compose up --build -d
```

Run Alembic database migrations inside the backend container:

```bash
docker compose exec backend alembic upgrade head
```

## Testing

### Frontend Type Check & Production Build

```bash
npm run lint
npm run build
```

### Backend Pytest Suite

```bash
cd backend
pip install -r requirements.txt
pytest -v
```

## AWS Deployment Guide

1. **Database:** Provision an Amazon RDS PostgreSQL 16 instance in a private subnet and set `DATABASE_URL` in your environment secrets.
2. **Compute:** Launch an AWS EC2 instance (or ECS Fargate service) with Docker and Docker Compose installed.
3. **Reverse Proxy & SSL:** Point your domain DNS `A` record to the EC2/ALB public IP, configure `nginx/nginx.conf`, and issue TLS certificates with Certbot (`certbot --nginx -d concierge.yourdomain.com`) or AWS ACM on an Application Load Balancer.
4. **CI/CD:** GitHub Actions (`.github/workflows/ci.yml`) automatically runs TypeScript linting, Vite build validation, and Python `pytest` checks on every push and pull request.

## Future Enhancements

- Multi-language real-time voice concierge using Gemini Live API
- PMS (Property Management System) webhook sync for automated room key issuance
- Housekeeping mobile push notifications and QR code in-room table ordering

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
