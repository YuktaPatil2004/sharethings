import { NotificationModel } from '../models/Notification.model.ts';
import type { NotificationItem } from '../types.ts';

export const notificationRepository = {
  async listByRecipient(recipientId: string): Promise<NotificationItem[]> {
    return NotificationModel.find({ recipientId }).sort({ createdAt: -1 }).lean<NotificationItem[]>();
  },

  async create(notification: NotificationItem): Promise<NotificationItem> {
    const doc = await NotificationModel.create(notification);
    return doc.toObject();
  },

  async markAllRead(recipientId: string): Promise<void> {
    await NotificationModel.updateMany({ recipientId, read: false }, { $set: { read: true } });
  },

  async markOneRead(id: string, recipientId: string): Promise<NotificationItem | null> {
    return NotificationModel.findOneAndUpdate(
      { id, recipientId },
      { $set: { read: true } },
      { new: true }
    ).lean<NotificationItem | null>();
  },
};
