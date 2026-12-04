import mongoose, { Schema } from 'mongoose';
import { PAYOUT_STATUSES } from '../constants/index.ts';
import type { PayoutRecord } from '../types.ts';

const PayoutSchema = new Schema<PayoutRecord>(
  {
    id: { type: String, required: true, unique: true, index: true },
    reference: { type: String, required: true, unique: true, index: true },
    lenderId: { type: String, required: true, index: true },
    rentalId: { type: String, required: true, unique: true, index: true },
    netAmount: { type: Number, required: true },
    status: { type: String, enum: PAYOUT_STATUSES, default: 'pending', index: true },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

export const PayoutModel = mongoose.models.Payout || mongoose.model<PayoutRecord>('Payout', PayoutSchema);
