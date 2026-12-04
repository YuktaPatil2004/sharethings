# TODO

## Current runtime: root `server.ts` + JSON store
- [x] Inspect the PRD, architecture diagram, frontend API calls, and existing backend.
- [x] Create backend context documentation.
- [x] Keep the current frontend `/api/*` behavior available.
- [x] Apply shared Express security headers, request IDs, API rate limiting, and body parsing through `server/app.ts`.
- [x] Expose the current `/api/*` handlers through `/api/v1/*` and verify route compatibility.
- [x] Standardize malformed JSON and unknown API route errors while keeping legacy `error` compatibility.
- [x] Enforce operation-specific admin roles and remaining-balance refund limits in the live API.
- [x] Restrict payment checkout by rental state and isolate idempotency replay by payer/rental.
- [x] Disable the simulated payment capture in production until a real provider is configured.

## Standalone Render API package
- [x] Add a self-contained `backend/` root with its own package manifest/lockfile and API-only Node entrypoint.
- [x] Include CORS configuration, environment example, health route, and backend-local test/typecheck scripts.
- [x] Add a Render Blueprint with `rootDir: backend` and generated production `SESSION_SECRET`.
- [ ] Configure the Render service to use Root Directory `backend`, build `npm ci && npm run build`, start `npm start`.
- [ ] Attach persistent storage and set `DATA_DIR`, or finish MongoDB migration before production use.

## Backend migration to the documented MongoDB architecture
- [ ] Add a modular Express app/bootstrap and connect it to `server.ts`.
- [ ] Wire environment config, MongoDB connection, indexes, seed/migration, health reporting, logging, and graceful shutdown.
- [ ] Complete auth and user module integration and verify legacy API compatibility.
- [ ] Implement categories, listings, and search.
- [ ] Implement rentals, availability, pickup/return, and scheduler.
- [ ] Replace the development payment simulator with a real gateway and webhook reconciliation (production checkout now fails closed; requires provider credentials/configuration).
- [ ] Complete payment receipts and payout reconciliation in the active runtime.
- [ ] Implement notifications, reviews, support cases, admin operations, and audit.
- [ ] Expand unit and integration tests for critical rules and authorization (current suite covers middleware, payment rules, and role policy).
- [ ] Remove the JSON store only after data migration and endpoint parity are verified.
- [ ] Update the API/database/security/deployment docs as each module is migrated.

## Known verification gap
- [ ] Add integration coverage; current test coverage is limited to the API rate limiter.
