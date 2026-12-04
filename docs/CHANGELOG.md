# Changelog

## [2026-12-04]
### Added
- Added a standalone `backend/` API package for service deployments configured with Root Directory `backend`, including independent scripts, dependency lockfile, CORS support, and backend-local tests.
- Added Render Blueprint configuration for the backend root and generated session secret.

- Applied Helmet security headers and a bounded, per-process API request limiter (120 requests per IP per minute) to the running Express server.
- Added configurable `TRUST_PROXY` and native Node test coverage for rate limiting.
- Extracted shared HTTP middleware into `server/app.ts` and wired the live entrypoint to it.
- Added a `/api/v1/*` alias to the live `/api/*` handlers and covered the rewrite with an HTTP integration test.
- Added centralized malformed-JSON and unexpected-error handling and standardized unknown API route responses.
- Restricted checkout to payable rental states, scoped idempotency replays to the same payer/rental, and disabled simulated captures in production until a gateway is configured.
- Enforced operation-specific staff RBAC, rejected inactive staff sessions, and validated case refunds against the remaining captured balance.
- Verified the live server on port 3017: legacy and versioned health routes return 200, unknown API routes return the standardized 404, and malformed JSON returns standardized 400.
- Switched `npm run dev` to Node 24 native TypeScript execution and removed the unused `tsx` dependency after confirming startup.

### Changed
- Reconciled backend context, migration TODO, testing, deployment, and README with the current runtime: the modular Mongoose backend is a partial scaffold and the live API still uses the JSON store.
- Replaced merge-conflicted README content with concise local development and implementation status.

### Not yet implemented
- MongoDB runtime cutover, full modular endpoint coverage, and automated tests remain tracked in `TODO.md`.
