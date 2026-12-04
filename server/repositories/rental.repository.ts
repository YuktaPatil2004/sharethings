import { ACTIVE_BOOKING_STATUSES, ACTIVE_RENTAL_RETENTION_STATUSES } from '../constants/index.ts';
import { RentalModel } from '../models/Rental.model.ts';
import type { Rental } from '../types.ts';

export const rentalRepository = {
  async findById(id: string): Promise<Rental | null> {
    return RentalModel.findOne({ id }).lean<Rental | null>();
  },

  async findByIdOrCode(idOrCode: string): Promise<Rental | null> {
    return RentalModel.findOne({ $or: [{ id: idOrCode }, { code: idOrCode }] }).lean<Rental | null>();
  },

  async findByIds(ids: string[]): Promise<Rental[]> {
    if (ids.length === 0) return [];
    return RentalModel.find({ id: { $in: ids } }).lean<Rental[]>();
  },

  async findByIdempotencyKey(borrowerId: string, idempotencyKey: string): Promise<Rental | null> {
    return RentalModel.findOne({ borrowerId, idempotencyKey }).lean<Rental | null>();
  },

  async listByParticipant(userId: string): Promise<Rental[]> {
    return RentalModel.find({ $or: [{ borrowerId: userId }, { lenderId: userId }] })
      .sort({ updatedAt: -1 })
      .lean<Rental[]>();
  },

  async listByLender(lenderId: string): Promise<Rental[]> {
    return RentalModel.find({ lenderId }).sort({ createdAt: -1 }).lean<Rental[]>();
  },

  async findOverlappingBookings(
    listingId: string,
    startDate: string,
    endDate: string,
    excludeRentalId?: string
  ): Promise<Rental[]> {
    const query: Record<string, unknown> = {
      listingId,
      status: { $in: [...ACTIVE_BOOKING_STATUSES] },
      startDate: { $lte: endDate },
      endDate: { $gte: startDate },
    };
    if (excludeRentalId) {
      query.id = { $ne: excludeRentalId };
    }
    return RentalModel.find(query).lean<Rental[]>();
  },

  async findAllActiveBookingsForListings(listingIds: string[]): Promise<Rental[]> {
    if (listingIds.length === 0) return [];
    return RentalModel.find({
      listingId: { $in: listingIds },
      status: { $in: [...ACTIVE_BOOKING_STATUSES] },
    }).lean<Rental[]>();
  },

  async findActiveBookingForListing(listingId: string): Promise<Rental | null> {
    return RentalModel.findOne({
      listingId,
      status: { $in: ['confirmed', 'ready_for_pickup', 'picked_up', 'due', 'overdue'] },
    }).lean<Rental | null>();
  },

  async listBookedRangesForListing(listingId: string): Promise<{ startDate: string; endDate: string }[]> {
    const rows = await RentalModel.find(
      { listingId, status: { $in: [...ACTIVE_BOOKING_STATUSES] } },
      { startDate: 1, endDate: 1, _id: 0 }
    ).lean<{ startDate: string; endDate: string }[]>();
    return rows;
  },

  async listPendingRequestsForListing(listingId: string): Promise<Rental[]> {
    return RentalModel.find({ listingId, status: 'requested' }).lean<Rental[]>();
  },

  async hasActiveRetentionRental(userId: string): Promise<Rental | null> {
    return RentalModel.findOne({
      $or: [{ borrowerId: userId }, { lenderId: userId }],
      status: { $in: [...ACTIVE_RENTAL_RETENTION_STATUSES] },
    }).lean<Rental | null>();
  },

  async listDueCheckCandidates(): Promise<Rental[]> {
    return RentalModel.find({ status: { $in: ['picked_up', 'due'] } }).lean<Rental[]>();
  },

  async flagActiveRentalsForUser(userId: string): Promise<void> {
    await RentalModel.updateMany(
      {
        $or: [{ borrowerId: userId }, { lenderId: userId }],
        status: { $in: ['confirmed', 'picked_up', 'due', 'overdue'] },
      },
      { $set: { flaggedForReview: true } }
    );
  },

  async countCompleted(): Promise<number> {
    return RentalModel.countDocuments({ status: 'completed' });
  },

  async create(rental: Rental): Promise<Rental> {
    const doc = await RentalModel.create(rental);
    return doc.toObject();
  },

  async updateById(id: string, updates: Partial<Rental>): Promise<Rental | null> {
    return RentalModel.findOneAndUpdate({ id }, { $set: updates }, { new: true }).lean<Rental | null>();
  },

  async transitionStatus(
    id: string,
    expectedStatuses: string[],
    updates: Partial<Rental>
  ): Promise<Rental | null> {
    return RentalModel.findOneAndUpdate(
      { id, status: { $in: expectedStatuses } },
      { $set: updates },
      { new: true }
    ).lean<Rental | null>();
  },
};
