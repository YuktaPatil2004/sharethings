import { ValidationError } from '../utils/errors.ts';
import { isValidIsoDate } from './common.ts';

export function validateCreateRentalBody(body: Record<string, unknown>) {
  const listingId = typeof body.listingId === 'string' ? body.listingId.trim() : '';
  if (!listingId) {
    throw new ValidationError('listingId is required.', 'listingId');
  }

  const days = Number(body.days);
  if (!Number.isInteger(days) || days < 1 || days > 30) {
    throw new ValidationError('Duration must be between 1 and 30 days.', 'days');
  }

  const today = new Date().toISOString().slice(0, 10);
  let startDate = today;
  if (body.startDate !== undefined) {
    if (typeof body.startDate !== 'string' || !isValidIsoDate(body.startDate)) {
      throw new ValidationError('startDate must be a valid YYYY-MM-DD date.', 'startDate');
    }
    if (body.startDate < today) {
      throw new ValidationError('startDate cannot be in the past.', 'startDate');
    }
    startDate = body.startDate;
  }

  const idempotencyKey =
    typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
      ? body.idempotencyKey.trim().slice(0, 128)
      : null;

  return { listingId, startDate, days, idempotencyKey };
}

export function validateDecisionBody(body: Record<string, unknown>) {
  const decision = body.decision;
  if (decision !== 'accept' && decision !== 'decline') {
    throw new ValidationError('Decision must be "accept" or "decline".', 'decision');
  }
  return { decision: decision as 'accept' | 'decline' };
}
