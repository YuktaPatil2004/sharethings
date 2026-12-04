# API_CONTRACT.md

# Target API Contract

The running server mounts the legacy `/api/...` handlers and rewrites `/api/v1/...` requests to those same handlers. The versioned prefix is an alias, so response behavior remains identical across both paths. The contract below describes the intended API shapes; keep it aligned with actual handler behavior as modules are migrated.

## Error Response Format
All error responses use:
```json
{
  "success": false,
  "message": "Human-readable error message",
  "error": "Human-readable error message",
  "code": "ERROR_CODE",
  "errors": []
}
```
(`error` mirrors `message` for compatibility with `src/lib/api.ts`.)

## Health & Categories
- `GET /api/v1/health` — Public — Returns `{ status, db, city, currency, commissionRate, activeListings }`.
- `GET /api/v1/categories` — Public — Returns `{ categories }`.

## Authentication (`/auth`)
- `POST /api/v1/auth/register` — Public (rate-limited) — Body: `{ displayName, emailOrPhone, password, locality? }` → `201 { message, emailOrPhone, verificationPreviewCode? }`.
- `POST /api/v1/auth/verify-otp` — Public (rate-limited) — Body: `{ emailOrPhone, code }` → `200 { token, user }`.
- `POST /api/v1/auth/resend-otp` — Public (rate-limited) — Body: `{ emailOrPhone }` → `200 { message, verificationPreviewCode? }`.
- `POST /api/v1/auth/login` — Public (rate-limited) — Body: `{ emailOrPhone, password }` → `200 { token, user }` or `403 { requiresVerification: true, emailOrPhone, verificationPreviewCode? }`.
- `POST /api/v1/auth/demo-member` — Public (when `ENABLE_DEMO_AUTH=true` / non-prod) → `200 { token, user }`.
- `POST /api/v1/auth/request-reset` — Public — Body: `{ emailOrPhone }` → `200 { message, resetPreviewToken? }`.
- `POST /api/v1/auth/reset-password` — Public — Body: `{ token, newPassword }` → `200 { message }`.
- `POST /api/v1/auth/logout` — Optional Auth — Revokes Bearer token → `200 { ok: true }`.
- `GET /api/v1/auth/me` — Optional Auth — Returns `{ user, isAdminSession }`.

## Users (`/users`)
- `GET /api/v1/users/:id/public` — Public — Returns `{ profile, reviews, listings }` (privacy-safe fields only).
- `PATCH /api/v1/users/me` — Auth — Body: `{ displayName?, locality?, notificationPrefs? }` → `200 { user }`.
- `POST /api/v1/users/me/export` — Auth — Returns `{ exportedAt, profile, listingsCount, rentalsCount, casesCount }`.
- `POST /api/v1/users/me/delete-request` — Auth — Deactivates account or returns `409` if active rental or open dispute exists.

## Listings (`/listings`, `/my-listings`)
- `GET /api/v1/listings` — Public — Query: `q, category, locality, maxPrice, maxDistance, conditions, sort, startDate, endDate, page?, limit?` → `200 { listings, total, city, availableLocalities }`.
- `GET /api/v1/listings/:id` — Public — Returns `{ listing, bookedRanges, lenderReviews, commissionRate }` (no `exactPickupAddress`).
- `GET /api/v1/my-listings` — Auth — Returns `{ listings, incomingRequests, earnings }`.
- `POST /api/v1/listings` — Auth (verified, active) — Creates listing in `review` status → `201 { listing }`.
- `PATCH /api/v1/listings/:id` — Auth (owner or admin/moderator) — Updates allowed fields/status/blockedDates; blocks price/locality/removal if active booking exists; notifies pending borrowers on material change → `200 { listing }`.

## Rentals (`/rentals`)
- `GET /api/v1/rentals` — Auth — Returns `{ rentals }` where user is borrower or lender (reveals `exactPickupAddress` only after payment confirmation).
- `GET /api/v1/rentals/:id` — Auth (participant or privileged ops) — Returns `{ rental, payment }`.
- `POST /api/v1/rentals` — Auth — Body: `{ listingId, startDate, days, idempotencyKey? }` → `201 { rental }` (or `200 { rental, deduplicated: true }`).
- `POST /api/v1/rentals/:id/decision` — Auth (lender only) — Body: `{ decision: 'accept' | 'decline' }` → `200 { rental }` (atomic overlap check on accept).
- `POST /api/v1/rentals/:id/cancel` — Auth (borrower or lender) — Cancels eligible rental and computes policy refund → `200 { rental }`.
- `POST /api/v1/rentals/:id/pickup` — Auth (borrower or lender) — Body: `{ exceptionNote? }` — Records party handover ack (moves to `picked_up` when both parties ack, or `disputed` + opens case if `exceptionNote` provided).
- `POST /api/v1/rentals/:id/return` — Auth (borrower or lender) — Records return ack (moves to `returned` on first ack, `completed` + payout update when both ack).

## Payments (`/payments`)
- `POST /api/v1/payments/checkout` — Auth (borrower on rental) — Body: `{ rentalId, idempotencyKey?, simulateOutcome? }` — Validates rental is `accepted`/`payment_pending`; successful idempotency replay is scoped to the same rental and payer. The current pilot simulator is disabled in production (`503`) until a real provider is configured.
- `POST /api/v1/payments/webhook` — Provider webhook (signature verified) — Idempotent provider callback reconciliation by `providerReference` / `idempotencyKey`.
- `GET /api/v1/payments/:id/receipt` — Auth (payer or privileged finance/admin) — Returns receipt details matching payment ledger.

## Notifications (`/notifications`)
- `GET /api/v1/notifications` — Auth — Returns `{ notifications, unreadCount }`.
- `POST /api/v1/notifications/mark-all-read` — Auth — Marks all recipient notifications read.
- `PATCH /api/v1/notifications/:id/read` — Auth (recipient only) — Marks one notification read.

## Reviews & Support Cases (`/reviews`, `/cases`)
- `POST /api/v1/reviews` — Auth (participant of `completed` rental, 1 per user per rental) — Body: `{ rentalId, rating, comment? }` → `201 { review }`.
- `GET /api/v1/cases` — Auth — Returns user's reported or rental-linked cases.
- `POST /api/v1/cases` — Auth (rental participant if `rentalId` given) — Body: `{ rentalId?, listingId?, category, description, evidenceSummary? }` → `201 { supportCase }`.

## Admin & Operations (`/admin`)
- `GET /api/v1/admin/bootstrap-status` — Public — Returns `{ envConfigured, claimed }`.
- `POST /api/v1/admin/bootstrap` — Public (only when unconfigured & unclaimed) — Sets initial admin passcode and issues admin session.
- `POST /api/v1/admin/login` — Public (rate-limited) — Verifies passcode, returns `{ token, user, isAdminSession: true }`.
- `GET /api/v1/admin/overview` — Admin/Ops RBAC — Returns KPIs, moderation queue, listings, cases, payments, users, categories, config, auditLog.
- `POST /api/v1/admin/listings/:id/moderate` — Moderator/Admin RBAC — Body: `{ decision: 'approve' | 'reject' | 'suspend', reason? }`.
- `POST /api/v1/admin/cases/:id/resolve` — Support/Finance/Admin RBAC — Body: `{ resolutionNote?, refundAmount? }`.
- `POST /api/v1/admin/users/:id/status` — Admin RBAC — Body: `{ status: 'active' | 'suspended', reason? }`.
- `POST /api/v1/admin/config` — Admin/Finance RBAC — Body: `{ commissionRate?, categoryId?, categoryActive?, city? }`.
- `GET /api/v1/admin/ledger/export` — Finance/Admin RBAC — Returns sanitized CSV ledger export.
