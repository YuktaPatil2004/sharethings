import { ListingModel } from '../models/Listing.model.ts';
import type { Listing } from '../types.ts';
import { escapeRegExp } from '../utils/helpers.ts';

export interface ListingSearchFilter {
  q?: string;
  category?: string;
  locality?: string;
  maxPrice?: number;
  maxDistance?: number;
  conditions?: string[];
  sort?: string;
}

export const listingRepository = {
  async findById(id: string): Promise<Listing | null> {
    return ListingModel.findOne({ id }).lean<Listing | null>();
  },

  async findByIds(ids: string[]): Promise<Listing[]> {
    if (ids.length === 0) return [];
    return ListingModel.find({ id: { $in: ids } }).lean<Listing[]>();
  },

  async countPublished(): Promise<number> {
    return ListingModel.countDocuments({ status: 'published' });
  },

  async countPendingReview(): Promise<number> {
    return ListingModel.countDocuments({ status: 'review' });
  },

  async listPublishedLocalities(): Promise<string[]> {
    return ListingModel.distinct('locality', { status: 'published' });
  },

  async searchPublished(filter: ListingSearchFilter): Promise<Listing[]> {
    const query: Record<string, unknown> = { status: 'published' };

    if (filter.category && filter.category !== 'all') {
      query.categorySlug = filter.category;
    }
    if (filter.locality && filter.locality !== 'all') {
      query.locality = { $regex: escapeRegExp(filter.locality), $options: 'i' };
    }
    if (typeof filter.maxPrice === 'number' && Number.isFinite(filter.maxPrice)) {
      query.pricePerDay = { $lte: filter.maxPrice };
    }
    if (typeof filter.maxDistance === 'number' && Number.isFinite(filter.maxDistance)) {
      query.distanceMiles = { $lte: filter.maxDistance };
    }
    if (filter.conditions && filter.conditions.length > 0) {
      query.condition = { $in: filter.conditions };
    }
    if (filter.q) {
      const rx = { $regex: escapeRegExp(filter.q), $options: 'i' };
      query.$or = [{ title: rx }, { description: rx }, { locality: rx }, { categoryLabel: rx }];
    }

    const sortObj: Record<string, 1 | -1> =
      filter.sort === 'price-asc'
        ? { pricePerDay: 1, createdAt: -1 }
        : filter.sort === 'distance-asc'
          ? { distanceMiles: 1, createdAt: -1 }
          : filter.sort === 'newest'
            ? { createdAt: -1 }
            : { createdAt: -1 };

    return ListingModel.find(query).sort(sortObj).lean<Listing[]>();
  },

  async listByOwner(ownerId: string, includeRemoved = false): Promise<Listing[]> {
    const query: Record<string, unknown> = { ownerId };
    if (!includeRemoved) {
      query.status = { $ne: 'removed' };
    }
    return ListingModel.find(query).sort({ createdAt: -1 }).lean<Listing[]>();
  },

  async listPublishedByOwner(ownerId: string): Promise<Listing[]> {
    return ListingModel.find({ ownerId, status: 'published' }).sort({ createdAt: -1 }).lean<Listing[]>();
  },

  async listAll(): Promise<Listing[]> {
    return ListingModel.find({}).sort({ createdAt: -1 }).lean<Listing[]>();
  },

  async listModerationQueue(): Promise<Listing[]> {
    return ListingModel.find({ status: { $in: ['review', 'rejected'] } })
      .sort({ createdAt: -1 })
      .lean<Listing[]>();
  },

  async create(listing: Listing): Promise<Listing> {
    const doc = await ListingModel.create(listing);
    return doc.toObject();
  },

  async updateById(id: string, updates: Partial<Listing>): Promise<Listing | null> {
    return ListingModel.findOneAndUpdate({ id }, { $set: updates }, { new: true }).lean<Listing | null>();
  },
};
