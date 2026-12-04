import mongoose, { Schema } from 'mongoose';
import type { Review } from '../types.ts';

const ReviewSchema = new Schema<Review>(
  {
    id: { type: String, required: true, unique: true, index: true },
    rentalId: { type: String, required: true, index: true },
    reviewerId: { type: String, required: true },
    revieweeId: { type: String, required: true, index: true },
    reviewerRole: { type: String, enum: ['borrower', 'lender'], required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '' },
    visible: { type: Boolean, default: true },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

ReviewSchema.index({ rentalId: 1, reviewerId: 1 }, { unique: true });

export const ReviewModel = mongoose.models.Review || mongoose.model<Review>('Review', ReviewSchema);
