import { PlatformConfigModel } from '../models/PlatformConfig.model.ts';
import type { PlatformConfig } from '../types.ts';

export const configRepository = {
  async get(): Promise<PlatformConfig> {
    const doc = await PlatformConfigModel.findOne({ key: 'default' }).lean<PlatformConfig | null>();
    if (!doc) {
      const fallback: PlatformConfig = {
        key: 'default',
        city: 'Bengaluru Pilot Area',
        currency: 'INR',
        commissionRate: 0.1,
        commissionRuleVersion: 'v1.0-10pct-rental-subtotal',
        prohibitedKeywords: ['firearm', 'weapon', 'explosive', 'prescription', 'hazardous', 'counterfeit'],
        adminPasscodeHash: null,
      };
      await PlatformConfigModel.create(fallback);
      return fallback;
    }
    return doc;
  },

  async update(updates: Partial<PlatformConfig>): Promise<PlatformConfig> {
    const doc = await PlatformConfigModel.findOneAndUpdate(
      { key: 'default' },
      { $set: updates },
      { new: true, upsert: true }
    ).lean<PlatformConfig>();
    return doc!;
  },
};
