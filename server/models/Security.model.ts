import mongoose, { Schema } from 'mongoose';

export interface OtpChallengeDoc {
  identifier: string;
  userId: string;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  lastSentAt: number;
  used: boolean;
}

const OtpChallengeSchema = new Schema<OtpChallengeDoc>(
  {
    identifier: { type: String, required: true, unique: true, lowercase: true, trim: true },
    userId: { type: String, required: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    attempts: { type: Number, default: 0 },
    lastSentAt: { type: Number, required: true },
    used: { type: Boolean, default: false },
  },
  { versionKey: false, collection: 'otp_challenges' }
);

export const OtpChallengeModel =
  mongoose.models.OtpChallenge || mongoose.model<OtpChallengeDoc>('OtpChallenge', OtpChallengeSchema);

export interface ResetChallengeDoc {
  tokenId: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  used: boolean;
}

const ResetChallengeSchema = new Schema<ResetChallengeDoc>(
  {
    tokenId: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    used: { type: Boolean, default: false },
  },
  { versionKey: false, collection: 'reset_challenges' }
);

export const ResetChallengeModel =
  mongoose.models.ResetChallenge || mongoose.model<ResetChallengeDoc>('ResetChallenge', ResetChallengeSchema);

export interface RevokedTokenDoc {
  jti: string;
  expiresAt: Date;
}

const RevokedTokenSchema = new Schema<RevokedTokenDoc>(
  {
    jti: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { versionKey: false, collection: 'revoked_tokens' }
);

export const RevokedTokenModel =
  mongoose.models.RevokedToken || mongoose.model<RevokedTokenDoc>('RevokedToken', RevokedTokenSchema);

export interface RateLimitDoc {
  key: string;
  count: number;
  blockedUntil: Date | null;
  expiresAt: Date;
}

const RateLimitSchema = new Schema<RateLimitDoc>(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, default: 0 },
    blockedUntil: { type: Date, default: null },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { versionKey: false, collection: 'rate_limits' }
);

export const RateLimitModel =
  mongoose.models.RateLimit || mongoose.model<RateLimitDoc>('RateLimit', RateLimitSchema);
