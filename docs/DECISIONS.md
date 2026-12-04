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

## DEC-003 — MongoDB Primary Persistence with Mongoose & Repository Abstraction
- **Decision:** Use MongoDB + Mongoose as the primary database layer (seeded idempotently from initial pilot fixtures when empty) behind dedicated repository modules.
- **Why:** Both the PRD (MERN stack constraint) and Architecture diagram specify MongoDB, and a local MongoDB instance is running. Repositories isolate Mongoose queries from business logic so services can be unit-tested with in-memory/mocked repositories.
- **Alternatives considered:** Continuing with `data/sharethings-db.json` (lacks concurrency safety, indexes, horizontal scalability, and contradicts PRD MERN stack).
- **Impact:** Added `mongoose` dependency; replaced in-memory Maps (`revokedTokens`, `otpChallenges`, `resetChallenges`, `authAttempts`) with MongoDB TTL-indexed collections.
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
- **Impact:** Backend runs directly under both `tsx server.ts` and `node server.ts`.
- **Date:** 2026-12-04
