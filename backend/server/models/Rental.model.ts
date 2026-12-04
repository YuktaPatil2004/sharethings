import mongoose, { Schema } from 'mongoose';
import { PAYMENT_STATUSES, RENTAL_STATUSES } from '../constants/index.ts';
import type { Rental } from '../types.ts';

const RentalSchema = new Schema<Rental>(
  {
    id: { type: String, required: true, unique: true, index: true },
    code: { type: String, required: true, unique: true, index: true },
    listingId: { type: String, required: true, index: true },
    borrowerId: { type: String, required: true, index: true },
    lenderId: { type: String, required: true, index: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    days: { type: Number, required: true, min: 1 },
    dailyRate: { type: Number, required: true },
    subtotal: { type: Number, required: true },
    platformFee: { type: Number, required: true },
    commissionRate: { type: Number, required: true },
    commissionRuleVersion: { type: String, required: true },
    securityDeposit: { type: Number, default: 0 },
    totalDue: { type: Number, required: true },
    status: { type: String, enum: RENTAL_STATUSES, default: 'requested', index: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid' },
    receiptCode: { type: String, default: null },
    pickupBorrowerAckAt: { type: String, default: null },
    pickupLenderAckAt: { type: String, default: null },
    returnBorrowerAckAt: { type: String, default: null },
    returnLenderAckAt: { type: String, default: null },
    cancellationFee: { type: Number, default: 0 },
    refundAmount: { type: Number, default: 0 },
    idempotencyKey: { type: String, default: null },
    flaggedForReview: { type: Boolean, default: false },
    dueReminderSent: { type: Boolean, default: false },
    overdueNoticeSent: { type: Boolean, default: false },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);

RentalSchema.index({ listingId: 1, status: 1, startDate: 1, endDate: 1 });
RentalSchema.index({ borrowerId: 1, idempotencyKey: 1 }, { sparse: true });

export const RentalModel = mongoose.models.Rental || mongoose.model<Rental>('Rental', RentalSchema);
