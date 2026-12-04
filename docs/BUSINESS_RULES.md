# BUSINESS_RULES.md

- **BR-001:** Only verified (`verified === true`), active (`status === 'active'`) users may create listings, submit rental requests, accept/decline requests, pay, acknowledge handovers, submit reviews, or open cases.
- **BR-002:** A single user account may act as both borrower and lender; a user cannot request to rent their own listing (`listing.ownerId !== borrowerId`).
- **BR-003:** New listings enter `review` moderation status; listings matching configured prohibited keywords are flagged with a `moderationReason`. Only `published` listings by `active` owners appear in public discovery.
- **BR-004:** `exactPickupAddress` must never be exposed in public listing/browse/profile endpoints. It is revealed only to rental participants once payment is confirmed (`confirmed`, `ready_for_pickup`, `picked_up`, `due`, `overdue`, `returned`, `completed`, `disputed`).
- **BR-005:** Active bookings (`accepted`, `payment_pending`, `confirmed`, `ready_for_pickup`, `picked_up`, `due`, `overdue`) block overlapping rental requests and overlapping lender acceptance (`409 Conflict`).
- **BR-006:** Lenders cannot alter `pricePerDay` or `locality`, or remove (`removed`) a listing while an active booking exists. Material edits notify pending (`requested`) borrowers.
- **BR-007:** Payment checkout is permitted ONLY when `rental.status` is `accepted` or `payment_pending` (and `borrowerId === authUser.id`). Duplicate payment attempts with the same `idempotencyKey` or on an already-paid rental return the existing payment without charging twice.
- **BR-008:** Platform commission is computed from `subtotal * config.commissionRate` and persisted alongside `commissionRuleVersion` on both Rental and Payment records for reproducibility.
- **BR-009:** Cancellation prior to pickup (`requested`, `accepted`, `payment_pending`, `confirmed`, `ready_for_pickup`) cancels the rental; if already paid, refund equals `totalDue - platformFee` (pilot policy) and payment/rental statuses update idempotently.
- **BR-010:** Pickup acknowledgement requires both borrower and lender timestamps before transitioning rental status from `confirmed` to `picked_up`. A pickup condition exception (`exceptionNote`) moves the rental to `disputed` and opens a support case.
- **BR-011:** Return acknowledgement transitions rental to `returned` on the first party confirmation and `completed` once both parties confirm, incrementing both users' `completedRentalsCount` and marking the lender payout `paid`.
- **BR-012:** Overdue rentals (`endDate < today` without return acknowledgement) are marked `overdue`, flagged for review, and trigger notifications to both parties. No automatic penalty fee is ever charged without approved policy.
- **BR-013:** Only participants in a `completed` rental may submit a review (at most one review per user per rental). Counterparty rating is recomputed deterministically from visible reviews.
- **BR-014:** Support cases linked to a `rentalId` may only be opened by the rental's borrower or lender (or staff).
- **BR-015:** Account deletion (`delete-request`) is blocked (`409`) while the user has an active rental or open/investigating/escalated dispute case.
- **BR-016:** Admin actions (moderation, case resolution/refund, user suspension/reinstatement, config/category updates, ledger export) require appropriate RBAC role permissions and emit append-only `AuditEvent` records. Refunds cannot exceed the captured payment's remaining refundable balance.
