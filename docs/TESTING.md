# TESTING.md

## Test Runner
Built-in Node.js test runner (`node --test` / `tsx --test`) using `node:assert/strict` with zero heavy test-framework bloat.

## Test Layers (`tests/`)
1. **Unit Tests (`tests/unit/`):**
   - Crypto/auth token signing, verification, password scrypt hashing, timing-safe comparison.
   - Validators & date overlap/commission calculation logic.
   - Service-level business rules using repository stubs/mocks (rental overlap rejection, checkout status guard, idempotent payment, two-party pickup & return acknowledgement, deletion retention hold, RBAC checks).
2. **Integration Tests (`tests/integration/`):**
   - Full Express HTTP (`app`) tests covering auth registration/OTP/login/logout, listing creation/moderation/search, rental lifecycle end-to-end, payment idempotency & failure recovery, pickup exception & dispute resolution, review eligibility, and admin RBAC + CSV export.
3. **Fixtures (`tests/fixtures/`):**
   - Deterministic seed builders for unit and integration tests.

## Priority Coverage
- Authentication, OTP verification, rate limiting, token revocation
- RBAC & resource ownership (no IDOR on rentals, cases, listings, notifications)
- Atomic booking overlap prevention & rental state machine guards
- Payment idempotency, commission calculation reproducibility, and refund bounds
- Overdue scheduler behavior (no auto-penalties)
