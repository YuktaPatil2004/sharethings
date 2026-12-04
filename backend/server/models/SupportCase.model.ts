import mongoose, { Schema } from 'mongoose';
import { CASE_STATUSES } from '../constants/index.ts';
import type { SupportCase } from '../types.ts';

const SupportCaseSchema = new Schema<SupportCase>(
  {
    id: { type: String, required: true, unique: true, index: true },
    code: { type: String, required: true, unique: true, index: true },
    rentalId: { type: String, default: null, index: true },
    listingId: { type: String, default: null },
    reporterId: { type: String, required: true, index: true },
    category: { type: String, required: true },
    description: { type: String, required: true },
    evidenceSummary: { type: String, default: '' },
    status: { type: String, enum: CASE_STATUSES, default: 'open', index: true },
    resolutionNote: { type: String, default: null },
    refundIssued: { type: Number, default: 0 },
    assignedRole: { type: String, default: 'Operations Specialist' },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);

export const SupportCaseModel =
  mongoose.models.SupportCase || mongoose.model<SupportCase>('SupportCase', SupportCaseSchema);
