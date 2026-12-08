# System Architecture — AI Hotel Concierge

## Overview

The Aurelia Grand AI-Powered Hotel Concierge platform uses a decoupled client-server architecture:

1. **Presentation Layer (React + TypeScript + Tailwind CSS + Vite)**:
   - Public landing showcase, Guest Portal (Dashboard, AI Chat, Service Requests, Bookings, Local Guide, Profile & Feedback), and Staff/Admin Operations Console.
   - Communicates exclusively over JSON REST endpoints with `Authorization: Bearer <JWT>` tokens held in memory.

2. **Application & AI Layer**:
   - **Runtime Preview Server (`server.ts`)**: Express + Node `node:sqlite` + `@google/genai` (`gemini-4-hydrogen`) with function-calling tools for verified bookings and room request creation.
   - **Production Python API (`backend/`)**: FastAPI + SQLAlchemy ORM + Alembic migrations + OpenAI-compatible AI service with rule-based hospitality fallback.

3. **Persistence Layer**:
   - Relational schema with 11 core entities (`users`, `guests`, `hotel_rooms`, `service_categories`, `service_requests`, `hotel_services`, `bookings`, `local_recommendations`, `chatbot_conversations`, `chatbot_messages`, `feedback`).

4. **Infrastructure & Reverse Proxy**:
   - Docker Compose orchestration with PostgreSQL 16, FastAPI/Uvicorn, and Nginx reverse proxy supporting SSL termination on AWS EC2/ECS + Amazon RDS.
