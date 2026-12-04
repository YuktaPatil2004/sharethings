import mongoose, { Schema } from 'mongoose';
import type { NotificationItem } from '../types.ts';

const NotificationSchema = new Schema<NotificationItem>(
  {
    id: { type: String, required: true, unique: true, index: true },
    recipientId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    linkPath: { type: String, required: true },
    category: { type: String, enum: ['rental', 'payment', 'reminder', 'listing', 'support'], required: true },
    read: { type: Boolean, default: false },
    deliveryStatus: { type: String, enum: ['delivered', 'retrying'], default: 'delivered' },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

NotificationSchema.index({ recipientId: 1, createdAt: -1 });

export const NotificationModel =
  mongoose.models.Notification || mongoose.model<NotificationItem>('Notification', NotificationSchema);
