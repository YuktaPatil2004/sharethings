# REQUIREMENTS.md

Derived from `public/assets/aistudio/ShareThings_Community_Rental_Platform_PRD_809a19f6.pdf` and cross-checked with the existing frontend in `src/`.

## Functional Requirements

### Authentication & Onboarding
- **REQ-001 (FR-AUTH-01)**
  - Description: Users can register with an approved email or phone identifier, display name, password, and optional locality; account is created in an unverified state and a verification challenge is issued.
  - Source: PRD §9.1 FR-AUTH-01, `SignInPage.tsx`
  - Priority: P0 (High)
  - Backend impact: `POST /api/v1/auth/register`, User model, OtpChallenge store, AuditEvent.
  - Status: Pending

- **REQ-002 (FR-AUTH-02)**
  - Description: System verifies user's identifier via 6-digit OTP before enabling rental transactions; enforces expiry, attempt limits, single-use, and resend cooldowns.
  - Source: PRD §9.1 FR-AUTH-02, `SignInPage.tsx`
  - Priority: P0 (High)
  - Backend impact: `POST /api/v1/auth/verify-otp`, `POST /api/v1/auth/resend-otp`, OtpChallenge model.
  - Status: Pending

- **REQ-003 (FR-AUTH-03)**
  - Description: Verified users can sign in (without revealing account existence on invalid credentials) and sign out (invalidating the active token).
  - Source: PRD §9.1 FR-AUTH-03, `AuthContext.tsx`, `SignInPage.tsx`
  - Priority: P0 (High)
  - Backend impact: `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`, RevokedToken model.
  - Status: Pending

- **REQ-004 (FR-AUTH-04)**
  - Description: Support password reset / account recovery via time-limited single-use reset token.
  - Source: PRD §9.1 FR-AUTH-04, `SignInPage.tsx`
  - Priority: P1 (Medium)
  - Backend impact: `POST /api/v1/auth/request-reset`, `POST /api/v1/auth/reset-password`, ResetChallenge model.
  - Status: Pending

- **REQ-005 (FR-AUTH-05)**
  - Description: Apply rate limits to authentication attempts and log throttling/failure security events.
  - Source: PRD §9.1 FR-AUTH-05
  - Priority: P0 (High)
  - Backend impact: Rate-limit middleware + persistent/shared attempt tracking + AuditEvent.
  - Status: Pending

### User Profile
- **REQ-006 (FR-USER-01 / FR-USER-02 / FR-USER-03 / FR-USER-04)**
  - Description: Users maintain a single account acting as borrower and/or lender, update permitted profile fields and notification preferences (keeping critical notices active), view privacy-safe public profiles, and exercise data export / deletion requests subject to open-dispute/active-rental retention holds.
  - Source: PRD §9.2, §12 NFR-PRIV-02, `ProfilePage.tsx`, `BrowsePage.tsx`
  - Priority: P0/P1 (High)
  - Backend impact: `GET /api/v1/users/:id/public`, `PATCH /api/v1/users/me`, `POST /api/v1/users/me/export`, `POST /api/v1/users/me/delete-request`.
  - Status: Pending

### Listing Management & Categories
- **REQ-007 (FR-LIST-01 .. FR-LIST-06)**
  - Description: Lenders create listings (title, description, active category, condition, daily price, deposit, photos, locality, pickup address, accessories, terms) entering `review` moderation; edit, pause, reactivate, or remove own listings (blocking material edits/removal when active bookings exist and notifying pending borrowers); manage blocked dates; support active/inactive admin categories.
  - Source: PRD §9.3, `CreateListingPage.tsx`, `MyListingsPage.tsx`
  - Priority: P0 (High)
  - Backend impact: `GET /api/v1/categories`, `GET /api/v1/my-listings`, `POST /api/v1/listings`, `PATCH /api/v1/listings/:id`, Listing & Category models.
  - Status: Pending

### Discovery & Search
- **REQ-008 (FR-SRCH-01 .. FR-SRCH-05)**
  - Description: Publicly browse published, active, non-suspended-owner listings; search by keyword; filter by category, locality, max price, max distance, condition, and date availability; sort by relevance, price, distance, recency; hide exact pickup addresses before confirmed rental.
  - Source: PRD §9.4, `BrowsePage.tsx`, `ListingDetailPage.tsx`
  - Priority: P0/P1 (High)
  - Backend impact: `GET /api/v1/listings`, `GET /api/v1/listings/:id`.
  - Status: Pending

### Rental Request & Lifecycle
- **REQ-009 (FR-RENT-01 .. FR-RENT-07)**
  - Description: Borrowers submit idempotent rental requests for valid future/available dates; lenders accept/decline with atomic overlap protection; both parties view status timeline and cancel under policy; both parties acknowledge pickup (or log condition exception creating a dispute) and return; background scheduler sends due reminders and marks overdue rentals without auto-penalties.
  - Source: PRD §9.5, `ListingDetailPage.tsx`, `MyRentalsPage.tsx`, `MyListingsPage.tsx`
  - Priority: P0 (High)
  - Backend impact: `GET /api/v1/rentals`, `GET /api/v1/rentals/:id`, `POST /api/v1/rentals`, `POST /api/v1/rentals/:id/decision`, `POST /api/v1/rentals/:id/cancel`, `POST /api/v1/rentals/:id/pickup`, `POST /api/v1/rentals/:id/return`, scheduler job.
  - Status: Pending

### Payments & Commission
- **REQ-010 (FR-PAY-01 .. FR-PAY-07)**
  - Description: Itemized checkout (subtotal, platform commission fee, security deposit, total) only for accepted/payment_pending rentals; idempotent payment capture and webhook reconciliation; configurable commission rule & version recorded on transaction; authorized refunds; receipts and lender payout visibility.
  - Source: PRD §9.6, `CheckoutPage.tsx`, `MyListingsPage.tsx`
  - Priority: P0/P1 (High)
  - Backend impact: `POST /api/v1/payments/checkout`, `POST /api/v1/payments/webhook`, `GET /api/v1/payments/:id/receipt`, Payment & Payout models.
  - Status: Pending

### Notifications
- **REQ-011 (FR-NOTIF-01 .. FR-NOTIF-03)**
  - Description: Generate in-app/queued notifications for lifecycle events, allow viewing and marking read/all-read, and record delivery status without failing underlying transactions.
  - Source: PRD §9.7, `NotificationsPage.tsx`, `AuthContext.tsx`
  - Priority: P0/P1 (High)
  - Backend impact: `GET /api/v1/notifications`, `POST /api/v1/notifications/mark-all-read`, `PATCH /api/v1/notifications/:id/read`.
  - Status: Pending

### Reviews, Reports & Support
- **REQ-012 (FR-TRUST-01 .. FR-TRUST-04)**
  - Description: Eligible participants in completed rentals submit one review per rental; users report listings/rentals/accounts or open support cases (restricted to participants for rental cases); authorized operators review and resolve disputes.
  - Source: PRD §9.8, `MyRentalsPage.tsx`, `SupportCasePage.tsx`, `AdminConsolePage.tsx`
  - Priority: P0/P1 (High)
  - Backend impact: `POST /api/v1/reviews`, `GET /api/v1/cases`, `POST /api/v1/cases`, `POST /api/v1/admin/cases/:id/resolve`.
  - Status: Pending

### Administration & Operations
- **REQ-013 (FR-ADM-01 .. FR-ADM-06)**
  - Description: Role-restricted admin & operations console (bootstrap/login + RBAC), listing moderation with audit trail, account suspension/reinstatement flagging active rentals, KPI & transaction/commission overview, CSV ledger export with formula-injection neutralization, platform config/category management, and append-only audit logging.
  - Source: PRD §9.9, §15, §18, `AdminConsolePage.tsx`
  - Priority: P0/P1 (High)
  - Backend impact: `/api/v1/admin/*` routes, RBAC middleware, AuditEvent model.
  - Status: Pending

### Assumptions
- **REQ-014 [ASSUMPTION]**
  - Description: Pilot Demo Member sign-in (`POST /api/auth/demo-member`) is retained for non-production / explicit `ENABLE_DEMO_AUTH=true` review workflows and disabled in strict production unless enabled.
  - Source: Existing `server.ts` + `AuthContext.tsx` + `SignInPage.tsx`
  - Priority: P1 (Medium)
  - Backend impact: `POST /api/v1/auth/demo-member` gated by config.
  - Status: Pending
