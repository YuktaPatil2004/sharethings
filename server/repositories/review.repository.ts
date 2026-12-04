import { ReviewModel } from '../models/Review.model.ts';
import type { Review } from '../types.ts';

export const reviewRepository = {
  async listVisibleByReviewee(revieweeId: string, limit?: number): Promise<Review[]> {
    const q = ReviewModel.find({ revieweeId, visible: true }).sort({ createdAt: -1 });
    if (limit) q.limit(limit);
    return q.lean<Review[]>();
  },

  async listByRentalIds(rentalIds: string[], reviewerId: string): Promise<Review[]> {
    if (rentalIds.length === 0) return [];
    return ReviewModel.find({ rentalId: { $in: rentalIds }, reviewerId }).lean<Review[]>();
  },

  async findByRentalAndReviewer(rentalId: string, reviewerId: string): Promise<Review | null> {
    return ReviewModel.findOne({ rentalId, reviewerId }).lean<Review | null>();
  },

  async create(review: Review): Promise<Review> {
    const doc = await ReviewModel.create(review);
    return doc.toObject();
  },
};
