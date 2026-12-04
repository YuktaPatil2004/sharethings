# Security

## Current JSON-backed runtime
- HMAC-SHA256 Bearer sessions expire after 12 hours. The signing key comes from `SESSION_SECRET`; production startup requires at least 32 characters. Set a stable secret to keep sessions valid across restarts.
- Passwords, OTPs, and recovery tokens are hashed with scrypt. Never return passwords or hashes.
- Auth flows have account/IP failure throttling. The Express API also applies a process-local cap of 120 requests per client IP per minute and returns `429` with `Retry-After` when exceeded. This limiter is an MVP safeguard; it is not shared across multiple app instances.
- Helmet applies security headers. CSP remains disabled to preserve the current Vite SPA behavior.
- Express does not trust forwarded IP headers by default. Configure `TRUST_PROXY` only when requests pass through a known proxy (for example, `1` for exactly one trusted proxy hop).
- Ownership and participant checks remain required for every sensitive read and mutation. Do not trust client-supplied user IDs, roles, or payment amounts.
- Operations routes enforce role-specific permissions: moderators manage listing decisions; support resolves cases without refunds; finance/admin issue refunds and export ledgers; only admins manage member status, city, and categories; finance/admin manage commission. Inactive staff sessions are rejected.
- Exact pickup addresses must remain hidden until payment confirmation. Never log passwords, tokens, passcodes, or provider secrets.
- The live payment route uses a pilot simulator only outside production. Production checkout returns `503` until a real gateway is configured; never treat the pilot simulator as a captured payment in production.

## Migration target
MongoDB-backed revocation, challenge storage, role middleware, service-level access checks, and database query protections in `server/` are partly scaffolded and are not all used by the running API. Verify each control as its module is migrated; see `TODO.md`.
