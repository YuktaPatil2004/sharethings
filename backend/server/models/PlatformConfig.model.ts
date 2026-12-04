import mongoose, { Schema } from 'mongoose';
import type { PlatformConfig } from '../types.ts';

const PlatformConfigSchema = new Schema<PlatformConfig>(
  {
    key: { type: String, default: 'default', unique: true },
    city: { type: String, required: true },
    currency: { type: String, required: true },
    commissionRate: { type: Number, required: true, min: 0, max: 0.3 },
    commissionRuleVersion: { type: String, required: true },
    prohibitedKeywords: { type: [String], default: [] },
    adminPasscodeHash: { type: String, default: null },
  },
  { versionKey: false }
);

export const PlatformConfigModel =
  mongoose.models.PlatformConfig || mongoose.model<PlatformConfig>('PlatformConfig', PlatformConfigSchema);
