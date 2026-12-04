import mongoose, { Schema } from 'mongoose';
import { USER_ROLES, USER_STATUSES } from '../constants/index.ts';
import type { User } from '../types.ts';

const UserSchema = new Schema<User>(
  {
    id: { type: String, required: true, unique: true, index: true },
    displayName: { type: String, required: true, trim: true },
    emailOrPhone: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    verified: { type: Boolean, default: false, index: true },
    role: { type: String, enum: USER_ROLES, default: 'member', index: true },
    status: { type: String, enum: USER_STATUSES, default: 'active', index: true },
    locality: { type: String, required: true, trim: true },
    avatarInitials: { type: String, required: true },
    rating: { type: Number, default: 5.0 },
    completedRentalsCount: { type: Number, default: 0 },
    responseTimeLabel: { type: String, default: 'New community member' },
    notificationPrefs: {
      emailEssential: { type: Boolean, default: true },
      smsAlerts: { type: Boolean, default: true },
      inAppUpdates: { type: Boolean, default: true },
    },
    deletionRequestedAt: { type: String, default: null },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

export const UserModel = mongoose.models.User || mongoose.model<User>('User', UserSchema);
