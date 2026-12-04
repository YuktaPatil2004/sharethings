# SECURITY.md

- **Authentication:** HMAC-SHA256 signed JWT-like Bearer tokens (`12h` TTL) with unique `jti`. Tokens revoked via `/logout` are persisted in MongoDB `revoked_tokens` (TTL-indexed).
- **Password Hashing:** `crypto.scryptSync` with 16-byte random salt and 64-byte derived key; constant-time comparison via `crypto.timingSafeEqual`. Never expose `password` or `passwordHash`.
- **OTP & Reset Challenges:** 6-digit OTP and password reset tokens are hashed with scrypt before persistence in MongoDB (`otp_challenges`, `reset_challenges`) with strict expiry (`10m` OTP, `15m` reset), max attempt limits (`5`), single-use enforcement, and resend cooldown (`25s`).
- **Authorization & Object-Level Access Control:**
  - `requireAuth` validates token signature, expiration, revocation, `verified === true`, and rejects `suspended` mutations and `deactivated` accounts.
  - `requireRoles(...roles)` enforces least-privilege RBAC across `moderator`, `support`, `finance`, `admin`, `super_admin`.
  - Services verify ownership/participation (`ownerId`, `borrowerId`, `lenderId`, `recipientId`) on every mutation and sensitive read; never trust client-supplied `userId`, `role`, or `amount`.
- **Rate Limiting:** Auth endpoints (`login`, `register`, `admin/login`, `resend-otp`) enforce persistent rate limits (`429 Too Many Requests`), plus a general API rate limiter.
- **Security Headers & CORS:** Set `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-XSS-Protection: 0`, `Strict-Transport-Security` (in production), and no wildcard CORS.
- **Input & Injection Prevention:** All untrusted inputs validated before use; MongoDB queries use Mongoose schema casting and escaped regexes for keyword search (`escapeRegExp`) to prevent NoSQL injection and ReDoS. CSV exports neutralize formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Secrets & Error Leakage:** `SESSION_SECRET`, `ADMIN_PASSCODE`, `MONGODB_URI`, and provider keys live in `.env` (gitignored). Production errors never leak stack traces or internal database errors.
- **Image/URL Safety:** Listing image URLs restricted to `http:`, `https:`, or relative `/` paths.
