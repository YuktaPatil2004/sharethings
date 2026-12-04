# ARCHITECTURE.md

Derived from `public/assets/aistudio/mermaid-diagram__14__f83fdeea.png` and adapted to the repository structure.

## System Topology

1. **Client Layer:**
   - React Responsive Web Application (`src/pages/*`, `src/context/AuthContext.tsx`)
   - Admin & Operations Console (`src/pages/AdminConsolePage.tsx`)
2. **Edge & Security Layer (Express Middleware Pipeline):**
   - `Node.js + Express API Gateway` (`server/app.ts`)
   - Request Correlation ID (`X-Request-Id`), Security Headers, Body Size Limits (`2mb`), API Rate Limiting
   - `Authentication & Authorization` (`requireAuth`, `optionalAuth`, `requireRoles`)
   - `RBAC + Resource Ownership Checks` (enforced in middleware and service layer)
3. **Application Layer — Modular Monolith (`server/`):**
   - `User & Profile Management` (`auth`, `users`)
   - `Item Listing Management` & `Listing Moderation` (`listings`, `categories`)
   - `Search & Discovery` (`listings` search/filter/sort)
   - `Availability Management` (blocked dates + overlap prevention)
   - `Rental Request & Lifecycle` & `Pickup & Return Management` (`rentals`)
   - `Payment & Commission` (`payments`)
   - `Notification Management` (`notifications`)
   - `Reviews & Ratings` (`reviews`)
   - `Reports & Dispute Management` (`cases`)
   - `Admin & Audit Management` (`admin`, `audit`)
4. **Data Layer:**
   - `MongoDB Database` (Mongoose models & repositories; primary persistent store)
   - `Object Storage Photos & Evidence` (validated URLs / pluggable media adapter; local/external URLs)
   - `Optional Redis Cache` (not required for MVP pilot; interfaces designed for stateless horizontal scaling)
5. **Asynchronous Processing:**
   - `Scheduled Jobs` (`server/jobs/rentalScheduler.ts`): periodic due-tomorrow reminders and overdue rental checks.
   - `Background Workers` (`server/jobs/notificationWorker.ts`): retry-safe notification dispatch logging.
6. **External Services (`server/integrations/`):**
   - `Payment Gateway` (`paymentProvider.ts`): payment intent/capture/refund abstraction
   - `Email / SMS / OTP Provider` (`messagingProvider.ts`): OTP, password reset, transactional alerts
   - `Maps / Geocoding API Optional`: locality-based text & precomputed distance fallback
7. **Infrastructure & Monitoring:**
   - Structured JSON logger with request correlation ID (`server/config/logger.ts`)
   - Health check endpoint (`GET /api/health` and `GET /api/v1/health`)
   - Environment secrets via `.env` (`server/config/env.ts`)

## Request Data Flow

```text
Frontend (React)
   ↓  HTTP JSON + Bearer JWT
Express App (Correlation ID → Security Headers → Rate Limiter → JSON Parser)
   ↓
Route (/api/* and /api/v1/*)
   ↓
Middleware (Auth → RBAC → Zod/Schema Validator)
   ↓
Controller (Parse HTTP input → Invoke Service → Format HTTP response)
   ↓
Service (Business rules, state transitions, atomic conflict checks, audit/notifications)
   ↓
Repository (Mongoose queries, atomic updates, projections)
   ↓
MongoDB Database
```
