import { PaymentModel } from '../models/Payment.model.ts';
import { PayoutModel } from '../models/Payout.model.ts';
import type { PaymentRecord, PayoutRecord } from '../types.ts';

export const paymentRepository = {
  async findById(id: string): Promise<PaymentRecord | null> {
    return PaymentModel.findOne({ id }).lean<PaymentRecord | null>();
  },

  async findByReference(reference: string): Promise<PaymentRecord | null> {
    return PaymentModel.findOne({ reference }).lean<PaymentRecord | null>();
  },

  async findByRentalId(rentalId: string): Promise<PaymentRecord | null> {
    return PaymentModel.findOne({ rentalId }).sort({ createdAt: -1 }).lean<PaymentRecord | null>();
  },

  async findSucceededByRentalId(rentalId: string): Promise<PaymentRecord | null> {
    return PaymentModel.findOne({ rentalId, status: 'succeeded' }).lean<PaymentRecord | null>();
  },

  async findSucceededByIdempotencyKey(idempotencyKey: string): Promise<PaymentRecord | null> {
    return PaymentModel.findOne({ idempotencyKey, status: 'succeeded' }).lean<PaymentRecord | null>();
  },

  async listAll(): Promise<PaymentRecord[]> {
    return PaymentModel.find({}).sort({ createdAt: -1 }).lean<PaymentRecord[]>();
  },

  async listSucceeded(): Promise<PaymentRecord[]> {
    return PaymentModel.find({ status: 'succeeded' }).lean<PaymentRecord[]>();
  },

  async create(payment: PaymentRecord): Promise<PaymentRecord> {
    const doc = await PaymentModel.create(payment);
    return doc.toObject();
  },

  async updateById(id: string, updates: Partial<PaymentRecord>): Promise<PaymentRecord | null> {
    return PaymentModel.findOneAndUpdate({ id }, { $set: updates }, { new: true }).lean<PaymentRecord | null>();
  },
};

export const payoutRepository = {
  async listByLender(lenderId: string): Promise<PayoutRecord[]> {
    return PayoutModel.find({ lenderId }).sort({ createdAt: -1 }).lean<PayoutRecord[]>();
  },

  async findByRentalId(rentalId: string): Promise<PayoutRecord | null> {
    return PayoutModel.findOne({ rentalId }).lean<PayoutRecord | null>();
  },

  async upsertForRental(payout: PayoutRecord): Promise<PayoutRecord> {
    const doc = await PayoutModel.findOneAndUpdate(
      { rentalId: payout.rentalId },
      { $setOnInsert: payout },
      { new: true, upsert: true }
    ).lean<PayoutRecord>();
    return doc!;
  },

  async markPaidByRentalId(rentalId: string): Promise<PayoutRecord | null> {
    return PayoutModel.findOneAndUpdate(
      { rentalId },
      { $set: { status: 'paid' } },
      { new: true }
    ).lean<PayoutRecord | null>();
  },
};
