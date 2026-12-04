# VALIDATION.md

All untrusted request inputs (`req.body`, `req.query`, `req.params`) are validated in `server/validators/` before reaching controllers/services.

## Field & Business Validations
- **Auth (`authValidator.ts`):**
  - `displayName`: trimmed string, 2–80 chars.
  - `emailOrPhone`: valid email regex or phone (`^\+?[0-9\-\s()]{7,18}$`), normalized lowercase.
  - `password` / `newPassword`: string, 6–128 chars.
  - `code` (OTP): trimmed 6-digit string (`^\d{6}$`).
- **User Profile (`userValidator.ts`):**
  - `displayName`: optional 2–80 chars.
  - `locality`: optional 2–80 chars.
  - `notificationPrefs`: object with boolean `smsAlerts`, `inAppUpdates`; `emailEssential` forced `true` server-side.
- **Listings (`listingValidator.ts`):**
  - `title`: 3–120 chars; `description`: 10–2000 chars.
  - `categorySlug`: active category in DB.
  - `condition`: enum `'Like New' | 'Good' | 'Well-Used'`.
  - `pricePerDay`: finite number `50..150000`; `securityDeposit`: finite number `0..500000`.
  - `locality`: 2–80 chars; `imageUrl`: validated `http:`, `https:`, or `/`.
  - `blockedDates`: array of valid `YYYY-MM-DD` strings (max 365 items).
  - Cross-field: reject `pricePerDay`/`locality` changes or `status: 'removed'` if active bookings exist.
- **Rentals (`rentalValidator.ts`):**
  - `listingId`: non-empty string; `startDate`: `YYYY-MM-DD`, not in the past (`>= today` UTC/local pilot check); `days`: integer `1..30`.
  - `decision`: `'accept' | 'decline'`.
- **Payments (`paymentValidator.ts`):**
  - `rentalId`: required non-empty string; `idempotencyKey`: optional trimmed string (max 128 chars).
- **Reviews & Support Cases (`trustValidator.ts`):**
  - `rating`: integer `1..5`; `comment`: trimmed string max 600 chars.
  - `case`: `description` min 10 chars (max 2000); `category` required string.
- **Admin (`adminValidator.ts`):**
  - `passcode`: string min 8 chars on bootstrap.
  - `moderate`: `decision` in `['approve', 'reject', 'suspend']`.
  - `resolveCase`: `refundAmount` finite `>= 0` (validated against payment balance in service).
  - `userStatus`: `'active' | 'suspended'`.
  - `config`: `commissionRate` in `0..0.3`, `city` 2–80 chars.
