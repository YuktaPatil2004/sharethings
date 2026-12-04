# PROJECT MEMORY

## Current State
- ShareThings has a combined root app and a self-contained API package at `backend/` for deployments that set Root Directory to `backend`.
- Both active API entrypoints currently persist product state using a JSON file; the `backend/` copy writes under its configured `DATA_DIR`.
- The `server/` Mongoose implementation is partial and is not yet the runtime data source.
- Current module: live HTTP bootstrap and security middleware. MongoDB migration is the next major phase.

## Completed
- Added Helmet and a bounded process-local API rate limiter before JSON parsing.
- Extracted shared HTTP middleware and proxy configuration into `server/app.ts`.
- Both dev and production now use Node 24 native TypeScript execution; `tsx` was removed.
- Added native Node tests for rate limiting, API aliases/error formatting, payment policy, and admin role permissions; `npm test` uses Node 24 test discovery.
- Mounted a `/api/v1/*` alias that reuses all current `/api/*` handlers, with an HTTP integration test.
- Added centralized JSON parse/runtime error middleware and a test for the documented malformed-JSON error shape.
- Enforced least-privilege staff permissions and validated refund amounts against the remaining captured balance.
- Restricted checkout state and scoped payment idempotency to the same payer/rental; production checkout now fails closed without a configured gateway.

## In Progress
- Migrate the API to MongoDB without splitting related user/rental state between stores.

## Important Decisions
- Keep `/api/*` frontend behavior compatible; `/api/v1/*` aliases those same handlers.
- Do not cut over individual identity/transaction flows while their linked resources still use another store.
- MongoDB is reachable locally at `127.0.0.1:27017`.

## Important Constraints
- Node 24+ supports the current erased TypeScript syntax and native tests.
- Do not expose exact pickup addresses before payment confirmation; do not add overdue penalties.
- `TRUST_PROXY` is unset by default; set only for known proxy topology.

## Known Issues
- JSON file persistence is single-process and not suitable for production concurrency or horizontal scaling.
- MongoDB models/repositories do not yet cover every API module; `server/app.ts` bootstraps middleware only.
- Rate limiting is process-local; shared storage is required for multi-instance deployment.
- Legacy API handlers still have some endpoint-specific errors and the JSON store; full MongoDB runtime cutover is outstanding.
- Production checkout is intentionally disabled until a real payment provider and credentials are configured.
- The standalone `backend/` service has its own package/lockfile, Node 24 entrypoint, copied API modules, CORS config, health route, and tests. Its MongoDB scaffold is still not wired to API handlers.
- MongoDB model/repository modules still are not connected to the legacy API runtime.
- Port 3000 was already occupied by an older app process during verification; this checkout was started and checked on port 3017, then stopped.
- Vite prints a non-fatal `__dirname` native-config warning; WebSocket port 24678 is also occupied by another process, but the HTTP API starts and responds.

## Next Actions
- Build and verify complete Mongo-backed application bootstrap and data migration before switching runtime.
- Implement and credential a real payment gateway before production financial flows; migrate user/auth and linked listing/rental data together.
- Add API integration tests for protected domain flows and complete the MongoDB cutover before calling the backend production-ready.

## Important Files
- `server.ts`: current API handlers and runtime entry point.
- `server/store.ts`: current JSON-backed domain state.
- `server/app.ts`: shared Express middleware setup.
- `server/config/database.ts`, `server/config/seed.ts`: Mongo connection and initial seed scaffold.
- `docs/TODO.md`: remaining implementation checklist.
