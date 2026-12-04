# DATABASE.md

Primary database: **MongoDB** via **Mongoose** (`sharethings` database).

## Collections & Schemas

1. **User (`users`)**
   - `id` (String, unique index), `displayName` (String), `emailOrPhone` (String, unique lowercase index), `passwordHash` (String, select: false by default), `verified` (Boolean), `role` (`member | moderator | support | finance | admin | super_admin`), `status` (`active | suspended | deactivated`), `locality` (String), `avatarInitials` (String), `rating` (Number), `completedRentalsCount` (Number), `responseTimeLabel` (String), `notificationPrefs` (`{ emailEssential, smsAlerts, inAppUpdates }`), `deletionRequestedAt` (String | null), `createdAt` (String).
2. **Category (`categories`)**
   - `id` (String, unique index), `slug` (String, unique index), `label` (String), `icon` (String), `active` (Boolean, index).
3. **Listing (`listings`)**
   - `id` (String, unique index), `code` (String, unique index), `ownerId` (String, index), `title` (String), `description` (String), `categorySlug` (String, index), `categoryLabel` (String), `condition` (`Like New | Good | Well-Used`), `pricePerDay` (Number, index), `securityDeposit` (Number), `locality` (String, index), `exactPickupAddress` (String), `distanceMiles` (Number), `availabilityLabel` (String), `blockedDates` ([String]), `includedAccessories` ([String]), `rentalTerms` (String), `imageUrl` (String), `status` (`draft | review | published | paused | rejected | removed`, index), `moderationReason` (String | null), `createdAt` (String).
   - Compound index: `{ status: 1, categorySlug: 1, pricePerDay: 1 }` for browse/filter queries; text index on `{ title: 'text', description: 'text', locality: 'text' }`.
4. **Rental (`rentals`)**
   - `id` (String, unique index), `code` (String, unique index), `listingId` (String, index), `borrowerId` (String, index), `lenderId` (String, index), `startDate` (String), `endDate` (String), `days` (Number), `dailyRate` (Number), `subtotal` (Number), `platformFee` (Number), `commissionRate` (Number), `commissionRuleVersion` (String), `securityDeposit` (Number), `totalDue` (Number), `status` (enum, index), `paymentStatus` (enum), `receiptCode` (String | null), `pickupBorrowerAckAt`, `pickupLenderAckAt`, `returnBorrowerAckAt`, `returnLenderAckAt`, `cancellationFee`, `refundAmount`, `idempotencyKey` (String | null, sparse index with `borrowerId`), `flaggedForReview`, `dueReminderSent`, `overdueNoticeSent`, `createdAt`, `updatedAt`.
   - Compound index: `{ listingId: 1, status: 1, startDate: 1, endDate: 1 }` for overlap detection.
5. **Payment (`payments`)**
   - `id` (String, unique index), `reference` (String, unique index), `receiptCode` (String), `rentalId` (String, index), `payerId` (String, index), `amount`, `commissionAmount`, `commissionRate`, `ruleVersion`, `status`, `providerCode`, `idempotencyKey` (String, unique sparse index when succeeded), `refundAmount`, `refundReason`, `createdAt`.
6. **Payout (`payouts`)**
   - `id` (String, unique index), `reference` (String, unique index), `lenderId` (String, index), `rentalId` (String, unique index), `netAmount`, `status` (`pending | processing | paid | failed`), `createdAt`.
7. **Review (`reviews`)**
   - `id` (String, unique index), `rentalId` (String, index), `reviewerId` (String), `revieweeId` (String, index), `reviewerRole` (`borrower | lender`), `rating` (Number 1..5), `comment` (String), `visible` (Boolean), `createdAt`.
   - Unique compound index: `{ rentalId: 1, reviewerId: 1 }` enforcing one review per user per rental.
8. **Notification (`notifications`)**
   - `id` (String, unique index), `recipientId` (String, index), `title`, `message`, `linkPath`, `category`, `read` (Boolean), `deliveryStatus`, `createdAt`.
   - Compound index: `{ recipientId: 1, createdAt: -1 }`.
9. **SupportCase (`support_cases`)**
   - `id` (String, unique index), `code` (String, unique index), `rentalId` (String | null, index), `listingId` (String | null), `reporterId` (String, index), `category`, `description`, `evidenceSummary`, `status` (`open | investigating | resolved | escalated | closed`, index), `resolutionNote`, `refundIssued`, `assignedRole`, `createdAt`, `updatedAt`.
10. **AuditEvent (`audit_events`)**
    - Append-only operational record: `id` (unique), `actorId`, `actorLabel`, `action`, `targetType`, `targetId`, `reason`, `priorState`, `newState`, `timestamp` (index `-1`).
11. **PlatformConfig (`platform_configs`)**
    - Singleton key `'default'`: `city`, `currency`, `commissionRate`, `commissionRuleVersion`, `prohibitedKeywords`, `adminPasscodeHash`.
12. **Auth & Security Ephemeral Collections (`otp_challenges`, `reset_challenges`, `revoked_tokens`, `rate_limits`)**
    - Persisted in MongoDB with TTL indexes (`expiresAt` / `blockedUntil`) so horizontal scaling & restarts preserve revocations, rate limits, OTPs, and reset tokens.

## Soft Deletion & Retention
- Listings use `status: 'removed'` (blocked if active booking exists).
- Users use `status: 'deactivated'` + `deletionRequestedAt` (blocked if open dispute or active rental exists per retention rules).
- Financial (`payments`, `payouts`) and `audit_events` records are never hard-deleted.
