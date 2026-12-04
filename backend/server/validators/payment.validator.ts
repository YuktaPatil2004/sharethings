import { ValidationError } from '../utils/errors.ts';

export function validateCheckoutBody(body: Record<string, unknown>) {
  const rentalId = typeof body.rentalId === 'string' ? body.rentalId.trim() : '';
  if (!rentalId) {
    throw new ValidationError('rentalId is required.', 'rentalId');
  }
  const idempotencyKey =
    typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
      ? body.idempotencyKey.trim().slice(0, 128)
      : undefined;
  const simulateOutcome = typeof body.simulateOutcome === 'string' ? body.simulateOutcome.trim() : undefined;

  return { rentalId, idempotencyKey, simulateOutcome };
}

export function validateReviewBody(body: Record<string, unknown>) {
  const rentalId = typeof body.rentalId === 'string' ? body.rentalId.trim() : '';
  if (!rentalId) {
    throw new ValidationError('rentalId is required.', 'rentalId');
  }
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ValidationError('Rating must be between 1 and 5 stars.', 'rating');
  }
  const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 600) : '';
  return { rentalId, rating, comment };
}

export function validateCreateCaseBody(body: Record<string, unknown>) {
  const category =
    typeof body.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 100) : 'General issue';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (description.length < 10 || description.length > 2000) {
    throw new ValidationError('Please provide at least 10 characters describing the issue.', 'description');
  }
  const rentalId = typeof body.rentalId === 'string' && body.rentalId.trim() ? body.rentalId.trim() : undefined;
  const listingId = typeof body.listingId === 'string' && body.listingId.trim() ? body.listingId.trim() : undefined;
  const evidenceSummary =
    typeof body.evidenceSummary === 'string' && body.evidenceSummary.trim()
      ? body.evidenceSummary.trim().slice(0, 500)
      : 'Submitted via Trust & Safety intake form';

  return { rentalId, listingId, category, description, evidenceSummary };
}

export function validateAdminModerateBody(body: Record<string, unknown>) {
  const decision = body.decision;
  if (decision !== 'approve' && decision !== 'reject' && decision !== 'suspend') {
    throw new ValidationError('Invalid moderation decision.', 'decision');
  }
  const reason =
    typeof body.reason === 'string' && body.reason.trim()
      ? body.reason.trim().slice(0, 500)
      : 'Moderation decision recorded';
  return { decision: decision as 'approve' | 'reject' | 'suspend', reason };
}

export function validateAdminResolveCaseBody(body: Record<string, unknown>) {
  const resolutionNote =
    typeof body.resolutionNote === 'string' && body.resolutionNote.trim()
      ? body.resolutionNote.trim().slice(0, 500)
      : 'Resolved by Operations';
  const refundAmount = Number(body.refundAmount ?? 0);
  if (!Number.isFinite(refundAmount) || refundAmount < 0) {
    throw new ValidationError('Refund amount must be a non-negative number.', 'refundAmount');
  }
  return { resolutionNote, refundAmount: Math.round(refundAmount * 100) / 100 };
}

export function validateAdminUserStatusBody(body: Record<string, unknown>) {
  const status = body.status;
  if (status !== 'active' && status !== 'suspended') {
    throw new ValidationError('Status must be "active" or "suspended".', 'status');
  }
  const reason =
    typeof body.reason === 'string' && body.reason.trim()
      ? body.reason.trim().slice(0, 500)
      : 'Administrative action';
  return { status: status as 'active' | 'suspended', reason };
}

export function validateAdminConfigBody(body: Record<string, unknown>) {
  const result: {
    city?: string;
    commissionRate?: number;
    categoryId?: string;
    categoryActive?: boolean;
  } = {};

  if (body.city !== undefined) {
    if (typeof body.city !== 'string' || body.city.trim().length < 2) {
      throw new ValidationError('City must be at least 2 characters.', 'city');
    }
    result.city = body.city.trim().slice(0, 80);
  }

  if (body.commissionRate !== undefined) {
    const rate = Number(body.commissionRate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 0.3) {
      throw new ValidationError('Commission rate must be between 0 and 0.30.', 'commissionRate');
    }
    result.commissionRate = Math.round(rate * 1000) / 1000;
  }

  if (typeof body.categoryId === 'string' && typeof body.categoryActive === 'boolean') {
    result.categoryId = body.categoryId.trim();
    result.categoryActive = body.categoryActive;
  }

  return result;
}
