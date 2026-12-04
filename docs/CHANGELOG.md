# CHANGELOG.md

## [2026-12-04]
### Added
- Created persistent AI context documentation under `/docs`.
- Modular backend architecture under `server/` (`config`, `constants`, `models`, `repositories`, `services`, `controllers`, `routes`, `middlewares`, `validators`, `integrations`, `jobs`, `utils`).
- MongoDB + Mongoose persistence with idempotent pilot seed and TTL-backed auth/rate-limit collections.
- Dual `/api/v1` and `/api` routing, centralized error handling, security headers, input validation, fine-grained RBAC, and payment webhook/receipt endpoints.
- Unit and integration test suite under `tests/`.

### Changed
- Refactored monolithic `server.ts` into modular application bootstrap delegating to `server/app.ts` and `server/server.ts`.
- Enforced strict rental state transitions on checkout, two-party pickup acknowledgement, participant checks on support cases, and refund bounds on dispute resolution.
