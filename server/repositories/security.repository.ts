import {
  OtpChallengeModel,
  RateLimitModel,
  ResetChallengeModel,
  RevokedTokenModel,
  type OtpChallengeDoc,
  type RateLimitDoc,
  type ResetChallengeDoc,
} from '../models/Security.model.ts';

export const securityRepository = {
  async isTokenRevoked(jti: string): Promise<boolean> {
    const found = await RevokedTokenModel.exists({ jti });
    return Boolean(found);
  },

  async revokeToken(jti: string, expiresAt: Date): Promise<void> {
    await RevokedTokenModel.updateOne({ jti }, { $set: { jti, expiresAt } }, { upsert: true });
  },

  async getRateLimit(key: string): Promise<RateLimitDoc | null> {
    return RateLimitModel.findOne({ key }).lean<RateLimitDoc | null>();
  },

  async saveRateLimit(key: string, count: number, blockedUntil: Date | null, expiresAt: Date): Promise<void> {
    await RateLimitModel.updateOne(
      { key },
      { $set: { key, count, blockedUntil, expiresAt } },
      { upsert: true }
    );
  },

  async clearRateLimit(key: string): Promise<void> {
    await RateLimitModel.deleteOne({ key });
  },

  async getOtpChallenge(identifier: string): Promise<OtpChallengeDoc | null> {
    return OtpChallengeModel.findOne({ identifier: identifier.toLowerCase() }).lean<OtpChallengeDoc | null>();
  },

  async upsertOtpChallenge(doc: OtpChallengeDoc): Promise<void> {
    await OtpChallengeModel.updateOne(
      { identifier: doc.identifier.toLowerCase() },
      { $set: doc },
      { upsert: true }
    );
  },

  async incrementOtpAttempts(identifier: string): Promise<void> {
    await OtpChallengeModel.updateOne({ identifier: identifier.toLowerCase() }, { $inc: { attempts: 1 } });
  },

  async markOtpUsed(identifier: string): Promise<void> {
    await OtpChallengeModel.updateOne({ identifier: identifier.toLowerCase() }, { $set: { used: true } });
  },

  async createResetChallenge(doc: ResetChallengeDoc): Promise<void> {
    await ResetChallengeModel.create(doc);
  },

  async getResetChallenge(tokenId: string): Promise<ResetChallengeDoc | null> {
    return ResetChallengeModel.findOne({ tokenId }).lean<ResetChallengeDoc | null>();
  },

  async markResetUsed(tokenId: string): Promise<void> {
    await ResetChallengeModel.updateOne({ tokenId }, { $set: { used: true } });
  },
};
