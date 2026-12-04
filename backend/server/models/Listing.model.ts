import mongoose, { Schema } from 'mongoose';
import { LISTING_CONDITIONS, LISTING_STATUSES } from '../constants/index.ts';
import type { Listing } from '../types.ts';

const ListingSchema = new Schema<Listing>(
  {
    id: { type: String, required: true, unique: true, index: true },
    code: { type: String, required: true, unique: true, index: true },
    ownerId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    categorySlug: { type: String, required: true, index: true },
    categoryLabel: { type: String, required: true },
    condition: { type: String, enum: LISTING_CONDITIONS, required: true },
    pricePerDay: { type: Number, required: true, min: 50, index: true },
    securityDeposit: { type: Number, default: 0, min: 0 },
    locality: { type: String, required: true, trim: true, index: true },
    exactPickupAddress: { type: String, required: true, trim: true },
    distanceMiles: { type: Number, default: 1.1 },
    availabilityLabel: { type: String, default: 'Pending moderation' },
    blockedDates: { type: [String], default: [] },
    includedAccessories: { type: [String], default: [] },
    rentalTerms: { type: String, default: 'Return clean and on time.' },
    imageUrl: { type: String, required: true },
    status: { type: String, enum: LISTING_STATUSES, default: 'review', index: true },
    moderationReason: { type: String, default: null },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

ListingSchema.index({ status: 1, categorySlug: 1, pricePerDay: 1 });
ListingSchema.index({ title: 'text', description: 'text', locality: 'text' });

export const ListingModel = mongoose.models.Listing || mongoose.model<Listing>('Listing', ListingSchema);
