# CONTEXT.md

- **Project name:** ShareThings
- **Project purpose:** City-based peer-to-peer community rental and neighbourhood sharing web platform enabling residents to list underused items, discover nearby items, request rentals, pay itemized charges, record handover/return, and resolve disputes.
- **Target users:** Visitors, Verified Community Members (acting contextually as Borrowers and/or Lenders from a single account), Moderators, Support Operators, Finance Operators, and Platform Administrators.
- **Core modules:**
  1. Authentication & Onboarding
  2. User & Profile Management
  3. Item Listing Management & Categories
  4. Search & Discovery
  5. Availability & Rental Request Lifecycle
  6. Pickup & Return Management
  7. Payment & Commission Ledger
  8. Notification Management
  9. Reviews & Ratings
  10. Reports, Support & Dispute Management
  11. Admin, Moderation & Audit Management
  12. Background Scheduler (Due reminders & overdue checks)
- **Technology stack:**
  - Frontend: React 19, Vite 8, Tailwind CSS 4, TypeScript
  - Backend: Node.js (v24), Express 4, TypeScript (modular monolith)
  - Database: MongoDB + Mongoose ODM
- **Backend architecture:** Modular monolith structured into Routes → Controllers → Services → Repositories → Models, with centralized Middleware (auth, RBAC, validation, rate limiting, security headers, correlation ID, error handling), Integrations, and Scheduled Jobs.
- **Database:** MongoDB (`sharethings` database) storing Users, Categories, Listings, Rentals, Payments, Payouts, Reviews, Notifications, SupportCases, AuditEvents, PlatformConfig, AuthTokens/Sessions, and VerificationChallenges.
- **Authentication strategy:** Stateless HMAC-SHA256 signed Bearer tokens (12h TTL) with database-backed token revocation (`jti`), scrypt password hashing, 6-digit OTP identifier verification, and password recovery tokens. Admin Console supports passcode bootstrap/login plus role-based staff sessions.
- **Authorization strategy:** Server-side RBAC (`member`, `moderator`, `support`, `finance`, `admin`, `super_admin`) combined with resource ownership and participant checks (`ownerId`, `borrowerId`, `lenderId`, `recipientId`, `reporterId`).
- **Important integrations:** Payment gateway adapter (simulated/pluggable provider), Email/SMS/OTP provider adapter (pluggable with preview codes in non-production), Object/Image URL validation, Optional Maps/Geocoding fallback via locality text.
- **Current implementation status:** The combined local app runs from root `server.ts`; a self-contained API package now also exists in `backend/` for Render Root Directory deployments. Both active APIs use the JSON store. `server/` contains a partial, unwired Mongoose scaffold; MongoDB runtime wiring and production gateway integration remain incomplete.
- **Current development phase:** Phase 1 — staged migration to the documented MongoDB modular monolith. Migrate one API module at a time while retaining frontend compatibility.
- **Important constraints:**
  - Single-city pilot default (`Bengaluru Pilot Area`, currency `INR`).
  - Preserve existing frontend `/api/*` compatibility while also exposing `/api/v1/*`.
  - No hard-coded secrets; no exposure of exact pickup addresses prior to confirmed payment; no auto-penalties on overdue rentals without approved policy.
  - Erasable TypeScript syntax (`import type`, no `enum` or parameter properties) so `node server.ts` runs natively on Node 24.
