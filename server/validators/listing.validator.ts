import { LISTING_CONDITIONS } from '../constants/index.ts';
import { ValidationError } from '../utils/errors.ts';
import { isSafeImageUrl } from '../utils/helpers.ts';
import { isValidIsoDate } from './common.ts';

export function validateCreateListingBody(body: Record<string, unknown>) {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const locality = typeof body.locality === 'string' ? body.locality.trim() : '';
  const categorySlug = typeof body.categorySlug === 'string' ? body.categorySlug.trim() : '';
  const rate = Number(body.pricePerDay);
  const deposit = Number(body.securityDeposit ?? 0);

  if (!title || title.length < 3 || title.length > 120) {
    throw new ValidationError('Item title is required (3 to 120 characters).', 'title');
  }
  if (!description || description.length < 10 || description.length > 2000) {
    throw new ValidationError('Please include a description and included accessories (10 to 2000 characters).', 'description');
  }
  if (!Number.isFinite(rate) || rate < 50 || rate > 150000) {
    throw new ValidationError('Daily rental rate must be between ₹50 and ₹1,50,000.', 'pricePerDay');
  }
  if (!Number.isFinite(deposit) || deposit < 0 || deposit > 500000) {
    throw new ValidationError('Security deposit must be between ₹0 and ₹5,00,000.', 'securityDeposit');
  }
  if (!locality || locality.length < 2 || locality.length > 80) {
    throw new ValidationError('Approximate neighbourhood is required.', 'locality');
  }
  if (!categorySlug) {
    throw new ValidationError('Please select an active item category.', 'categorySlug');
  }

  const rawCond = body.condition;
  const condition =
    typeof rawCond === 'string' && (LISTING_CONDITIONS as readonly string[]).includes(rawCond)
      ? (rawCond as 'Like New' | 'Good' | 'Well-Used')
      : 'Good';

  const blockedDates = Array.isArray(body.blockedDates)
    ? body.blockedDates.filter((d): d is string => typeof d === 'string' && isValidIsoDate(d)).slice(0, 365)
    : [];

  const includedAccessories = Array.isArray(body.includedAccessories)
    ? body.includedAccessories.filter((s): s is string => typeof s === 'string' && Boolean(s.trim())).map((s) => s.trim()).slice(0, 8)
    : undefined;

  const imageUrl = typeof body.imageUrl === 'string' && isSafeImageUrl(body.imageUrl.trim()) ? body.imageUrl.trim() : undefined;
  const exactPickupAddress = typeof body.exactPickupAddress === 'string' && body.exactPickupAddress.trim()
    ? body.exactPickupAddress.trim().slice(0, 240)
    : undefined;
  const rentalTerms = typeof body.rentalTerms === 'string' && body.rentalTerms.trim()
    ? body.rentalTerms.trim().slice(0, 500)
    : undefined;

  return {
    title,
    description,
    categorySlug,
    condition,
    pricePerDay: Math.round(rate * 100) / 100,
    securityDeposit: Math.round(deposit * 100) / 100,
    locality,
    exactPickupAddress,
    blockedDates,
    includedAccessories,
    rentalTerms,
    imageUrl,
  };
}

export function validateUpdateListingBody(body: Record<string, unknown>) {
  const result: {
    status?: 'paused' | 'published' | 'removed';
    pricePerDay?: number;
    blockedDates?: string[];
    title?: string;
    description?: string;
    locality?: string;
    exactPickupAddress?: string;
    availabilityLabel?: string;
  } = {};

  if (body.status !== undefined) {
    if (body.status !== 'paused' && body.status !== 'published' && body.status !== 'removed') {
      throw new ValidationError('Invalid listing status transition.', 'status');
    }
    result.status = body.status;
  }

  if (body.pricePerDay !== undefined) {
    const rate = Number(body.pricePerDay);
    if (!Number.isFinite(rate) || rate < 50 || rate > 150000) {
      throw new ValidationError('Daily rental rate must be between ₹50 and ₹1,50,000.', 'pricePerDay');
    }
    result.pricePerDay = Math.round(rate * 100) / 100;
  }

  if (body.title !== undefined) {
    if (typeof body.title !== 'string' || body.title.trim().length < 3) {
      throw new ValidationError('Item title must be at least 3 characters.', 'title');
    }
    result.title = body.title.trim().slice(0, 120);
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string' || body.description.trim().length < 10) {
      throw new ValidationError('Description must be at least 10 characters.', 'description');
    }
    result.description = body.description.trim().slice(0, 2000);
  }

  if (body.locality !== undefined) {
    if (typeof body.locality !== 'string' || body.locality.trim().length < 2) {
      throw new ValidationError('Approximate neighbourhood is required.', 'locality');
    }
    result.locality = body.locality.trim().slice(0, 80);
  }

  if (typeof body.exactPickupAddress === 'string' && body.exactPickupAddress.trim().length >= 4) {
    result.exactPickupAddress = body.exactPickupAddress.trim().slice(0, 240);
  }

  if (typeof body.availabilityLabel === 'string' && body.availabilityLabel.trim().length >= 2) {
    result.availabilityLabel = body.availabilityLabel.trim().slice(0, 80);
  }

  if (body.blockedDates !== undefined) {
    if (!Array.isArray(body.blockedDates)) {
      throw new ValidationError('blockedDates must be an array of YYYY-MM-DD dates.', 'blockedDates');
    }
    result.blockedDates = Array.from(
      new Set(body.blockedDates.filter((d): d is string => typeof d === 'string' && isValidIsoDate(d)))
    ).slice(0, 365);
  }

  return result;
}
