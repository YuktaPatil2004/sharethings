import { ACTIVE_RENTAL_RETENTION_STATUSES } from '../constants/index.ts';
import { auditRepository } from '../repositories/audit.repository.ts';
import { caseRepository } from '../repositories/case.repository.ts';
import { listingRepository } from '../repositories/listing.repository.ts';
import { rentalRepository } from '../repositories/rental.repository.ts';
import { reviewRepository } from '../repositories/review.repository.ts';
import { securityRepository } from '../repositories/security.repository.ts';
import { userRepository } from '../repositories/user.repository.ts';
import type { Listing, User } from '../types.ts';
import { verifySessionTokenSignature } from '../utils/crypto.ts';
import { ConflictError, NotFoundError } from '../utils/errors.ts';
import { generateInitials, sanitizeUserSelf, toPublicUser } from '../utils/helpers.ts';

function sanitizeListingForPublic(listing: Listing, owner: User | undefined) {
  return {
    id: listing.id,
    code: listing.code,
    ownerId: listing.ownerId,
    title: listing.title,
    description: listing.description,
    categorySlug: listing.categorySlug,
    categoryLabel: listing.categoryLabel,
    condition: listing.condition,
    pricePerDay: listing.pricePerDay,
    securityDeposit: listing.securityDeposit,
    locality: listing.locality,
    distanceMiles: listing.distanceMiles,
    availabilityLabel: listing.availabilityLabel,
    blockedDates: listing.blockedDates,
    includedAccessories: listing.includedAccessories,
    rentalTerms: listing.rentalTerms,
    imageUrl: listing.imageUrl,
    status: listing.status,
    createdAt: listing.createdAt,
    lender: owner ? toPublicUser(owner) : null,
  };
}

export const userService = {
  async getPublicProfile(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user || user.status === 'deactivated') {
      throw new NotFoundError('Community member not found.');
    }

    const [rawReviews, rawListings] = await Promise.all([
      reviewRepository.listVisibleByReviewee(user.id),
      listingRepository.listPublishedByOwner(user.id),
    ]);

    const reviewerIds = Array.from(new Set(rawReviews.map((r) => r.reviewerId)));
    const reviewers = await userRepository.findByIds(reviewerIds);
    const reviewerMap = new Map(reviewers.map((u) => [u.id, u]));

    const reviews = rawReviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      reviewerRole: r.reviewerRole,
      reviewerName: reviewerMap.get(r.reviewerId)?.displayName || 'Community Member',
      createdAt: r.createdAt,
    }));

    return {
      profile: toPublicUser(user),
      reviews,
      listings: rawListings.map((l) => sanitizeListingForPublic(l, user)),
    };
  },

  async updateMe(
    user: User,
    updates: {
      displayName?: string;
      locality?: string;
      notificationPrefs?: { emailEssential: boolean; smsAlerts: boolean; inAppUpdates: boolean };
    }
  ) {
    const patch: Partial<User> = {};
    if (updates.displayName) {
      patch.displayName = updates.displayName;
      patch.avatarInitials = generateInitials(updates.displayName);
    }
    if (updates.locality) {
      patch.locality = updates.locality;
    }
    if (updates.notificationPrefs) {
      patch.notificationPrefs = { ...updates.notificationPrefs, emailEssential: true };
    }
    const updated = await userRepository.updateById(user.id, patch);
    return { user: sanitizeUserSelf(updated || user) };
  },

  async exportMyData(user: User) {
    const [myRentals, myListings] = await Promise.all([
      rentalRepository.listByParticipant(user.id),
      listingRepository.listByOwner(user.id, true),
    ]);
    const myCases = await caseRepository.listForUser(
      user.id,
      myRentals.map((r) => r.id)
    );

    await auditRepository.append({
      actorId: user.id,
      actorLabel: user.displayName,
      action: 'data_export_requested',
      targetType: 'user',
      targetId: user.id,
      reason: 'User requested personal data export',
      priorState: null,
      newState: 'exported',
    });

    return {
      exportedAt: new Date().toISOString(),
      profile: sanitizeUserSelf(user),
      listingsCount: myListings.length,
      rentalsCount: myRentals.length,
      casesCount: myCases.length,
    };
  },

  async requestDeletion(user: User, rawToken?: string) {
    const myRentals = await rentalRepository.listByParticipant(user.id);
    const activeRental = myRentals.find((r) =>
      (ACTIVE_RENTAL_RETENTION_STATUSES as readonly string[]).includes(r.status)
    );
    const openDispute = await caseRepository.findOpenForUser(
      user.id,
      myRentals.map((r) => r.id)
    );

    if (openDispute || activeRental) {
      throw new ConflictError(
        'Account deletion is paused under retention rules while an active rental or open dispute case exists. Financial & dispute records are retained until closure.',
        { holdReason: openDispute ? `Open case ${openDispute.code}` : `Active rental ${activeRental?.code}` }
      );
    }

    await userRepository.updateById(user.id, {
      deletionRequestedAt: new Date().toISOString(),
      status: 'deactivated',
    });

    if (rawToken) {
      const payload = verifySessionTokenSignature(rawToken);
      if (payload) {
        await securityRepository.revokeToken(payload.jti, new Date(payload.exp));
      }
    }

    await auditRepository.append({
      actorId: user.id,
      actorLabel: user.displayName,
      action: 'account_deactivated',
      targetType: 'user',
      targetId: user.id,
      reason: 'User requested account deletion',
      priorState: 'active',
      newState: 'deactivated',
    });

    return { message: 'Account deactivated and scheduled for deletion under retention policy.' };
  },
};
