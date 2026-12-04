import mongoose, { Schema } from 'mongoose';
import { PAYMENT_STATUSES } from '../constants/index.ts';
import type { PaymentRecord } from '../types.ts';

const PaymentSchema = new Schema<PaymentRecord>(
  {
    id: { type: String, required: true, unique: true, index: true },
    reference: { type: String, required: true, unique: true, index: true },
    receiptCode: { type: String, default: '' },
    rentalId: { type: String, required: true, index: true },
    payerId: { type: String, required: true, index: true },
    amount: { type: Number, required: true },
    commissionAmount: { type: Number, required: true },
    commissionRate: { type: Number, required: true },
    ruleVersion: { type: String, required: true },
    status: { type: String, enum: PAYMENT_STATUSES, required: true, index: true },
    providerCode: { type: String, required: true },
    idempotencyKey: { type: String, required: true, index: true },
    refundAmount: { type: Number, default: 0 },
    refundReason: { type: String, default: null },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

PaymentSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { status: 'succeeded' } }
);

export const PaymentModel = mongoose.models.Payment || mongoose.model<PaymentRecord>('Payment', PaymentSchema);
