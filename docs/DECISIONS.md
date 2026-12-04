# DECISIONS.md

## DEC-001 — Dual API Prefix (`/api/v1` and `/api`)
- **Decision:** Mount all API routes under both `/api/v1` and `/api`.
- **Why:** Master API design rules prescribe `/api/v1/`, while the existing React frontend (`src/pages/*`, `src/context/AuthContext.tsx`) calls `/api/*`. Dual mounting maintains 100% frontend compatibility without breaking the versioned API standard.
- **Alternatives considered:** Rewriting all frontend API calls to `/api/v1/` (risks regressions) or dropping `/api/v1/`.
- **Impact:** All routes and OpenAPI/contract docs support `/api/v1/...` with `/api/...` as an alias.
- **Date:** 2026-12-04

## DEC-002 — Backend Folder Placement (`server/` + root `server.ts`)
- **Decision:** Organize the modular backend inside `server/` (`config/`, `constants/`, `controllers/`, `integrations/`, `jobs/`, `middlewares/`, `models/`, `repositories/`, `routes/`, `services/`, `utils/`, `validators/`, `app.ts`) with root `server.ts` as the startup entrypoint and `tests/` at the repo root.
- **Why:** The repository root `src/` already houses the React frontend, and `package.json` runs `server.ts` (`tsx server.ts` / `node server.ts`). Keeping `server/` prevents colliding with `src/` and preserves build/dev scripts.
- **Alternatives considered:** Moving frontend or creating a nested `backend/` package (unnecessary restructuring against Section 18 guidance).
- **Impact:** Clean separation between frontend (`src/`) and backend (`server/`), shared TypeScript checking via `npm run lint`.
- **Date:** 2026-12-04

## DEC-003 — MongoDB Target Persistence with Mongoose & Repository Abstraction
- **Decision:** The target runtime uses MongoDB + Mongoose behind dedicated repository modules. This decision describes the target; the current running API still uses `server/store.ts` and the JSON file store.
- **Why:** The PRD (MERN stack constraint) and Architecture diagram specify MongoDB. Repositories isolate Mongoose queries from business logic so services can be unit-tested with in-memory/mocked repositories.
- **Alternatives considered:** Continuing with `data/sharethings-db.json` (lacks concurrency safety, indexes, horizontal scalability, and contradicts PRD MERN stack).
- **Impact:** Mongoose models and some repositories/services exist as an unwired migration scaffold. MongoDB is not yet the primary runtime, and replacing the JSON store remains pending until endpoint parity and data migration are verified.
- **Date:** 2026-12-04

## DEC-004 — Backward-Compatible Standardized Error Payload
- **Decision:** Return `{ success: false, message, error: message, code, errors, ... }` on all API errors.
- **Why:** Standardizes centralized error handling (`success`, `message`, `code`, `errors`) while keeping `error` so existing frontend `ApiError` handling (`parsed.error`) works unchanged.
- **Alternatives considered:** Changing `src/lib/api.ts` only (would still break any direct callers expecting `error`).
- **Impact:** Unified `AppError` hierarchy and centralized error middleware.
- **Date:** 2026-12-04

## DEC-005 — Two-Party Pickup Acknowledgement Compatible with Existing UI
- **Decision:** Keep `pickupBorrowerAckAt` and `pickupLenderAckAt` timestamped per party, keep rental status at `confirmed` until both parties acknowledge pickup (moving to `picked_up` once both have confirmed), and route condition exceptions immediately to `disputed` + support case.
- **Why:** PRD FR-RENT-06 requires pickup acknowledgement by both parties. Existing `MyRentalsPage.tsx` and `MyListingsPage.tsx` both render the `Acknowledge pickup` button only while `status === 'confirmed'`. Moving immediately to `picked_up` on the first ack previously hid the button from the second party.
- **Alternatives considered:** Using `ready_for_pickup` (existing UI buttons only check `status === 'confirmed'`).
- **Impact:** Both borrower and lender can independently confirm handover; repeated clicks by the same party are idempotent.
- **Date:** 2026-12-04

## DEC-006 — Fine-Grained Staff RBAC + Existing Console Passcode Compatibility
- **Decision:** Enforce role-based permissions (`member`, `moderator`, `support`, `finance`, `admin`, `super_admin`) on all privileged routes while preserving `/api/admin/bootstrap` and `/api/admin/login` passcode sign-in for the Operations Console UI.
- **Why:** PRD §15 mandates least-privilege role separation (e.g., moderators cannot issue refunds; support cannot modify commission config), while the existing Admin Console authenticates via passcode as `usr-ops` (`admin` role).
- **Alternatives considered:** Single `isAdminSession` boolean without role checks.
- **Impact:** Staff users with narrower roles can log in via standard auth and access only their permitted admin endpoints.
- **Date:** 2026-12-04

## DEC-007 — Erasable TypeScript Syntax for Node 24 Native Execution
- **Decision:** Avoid TypeScript `enum` declarations and constructor parameter properties in `server/` and `server.ts`, using union types and `import type`.
- **Why:** `package.json` defines `"start": "node server.ts"`, which uses Node 24's built-in type-stripping loader.
- **Alternatives considered:** Compiling backend via `tsc` to `dist/` (would alter `package.json` start workflow).
- **Impact:** The dev and production scripts run the backend directly with `node server.ts`, without a TypeScript runtime package.
- **Date:** 2026-12-04

## DEC-008 — Versioned API Alias
- **Decision:** Rewrite `/api/v1/*` requests to the existing `/api/*` handlers in the Express bootstrap.
- **Why:** The frontend uses `/api/*`; duplicating every route would risk response and authorization drift.
- **Alternatives considered:** Duplicate route declarations or update all frontend calls.
- **Impact:** Both prefixes currently share handler behavior and are covered by an HTTP integration test.
- **Date:** 2026-12-04

## DEC-009 — Fail Closed for Production Payments
- **Decision:** Keep the simulated checkout available outside production, but return `503` for production checkout until a real payment gateway is configured.
- **Why:** The pilot simulator cannot confirm external funds capture and must not issue production receipts or payouts as if it had.
- **Alternatives considered:** Treating simulator success as capture (unsafe) or removing the local demo checkout entirely.
- **Impact:** Production financial flows require provider integration and credentials before launch.
- **Date:** 2026-12-04
