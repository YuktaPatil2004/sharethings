# Testing

## Current state
- `npm run lint` runs `tsc --noEmit` across the current TypeScript project.
- `npm run build` builds the frontend with Vite.
- `npm test` uses Node 24's native test runner and includes unit tests for rate limiting, payment rules, and role permissions plus HTTP integration tests for API prefix rewriting and malformed JSON.
- The live server was also started on an alternate port and checked for health, alias routing, not-found, and invalid JSON responses.

## Required coverage as modules are migrated
- Auth: password hashing, OTP expiry/attempt limits, rate limits, token revocation.
- Authorization: role access and object ownership for listings, rentals, cases, and notifications.
- Rental lifecycle: overlap prevention, valid state transitions, idempotency, two-party pickup/return.
- Payments: idempotency, webhook verification, commission calculation, refund bounds.
- Data integrity: deletion holds, audit events, scheduler behavior without automatic penalties.

Use the built-in Node test runner with deterministic fixtures; add tests alongside each migrated module.
