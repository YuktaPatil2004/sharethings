import { messagingProvider } from '../integrations/messagingProvider.ts';
import { notificationRepository } from '../repositories/notification.repository.ts';
import type { NotificationItem } from '../types.ts';
import { NotFoundError } from '../utils/errors.ts';
import { generateId } from '../utils/helpers.ts';

export const notificationService = {
  async send(input: {
    recipientId: string;
    title: string;
    message: string;
    linkPath: string;
    category: NotificationItem['category'];
  }): Promise<NotificationItem> {
    const deliveryStatus = await messagingProvider.dispatchNotification(input.recipientId, input.title);
    return notificationRepository.create({
      id: generateId('notif', 4),
      recipientId: input.recipientId,
      title: input.title,
      message: input.message,
      linkPath: input.linkPath,
      category: input.category,
      read: false,
      deliveryStatus,
      createdAt: new Date().toISOString(),
    });
  },

  async listForUser(userId: string) {
    const notifications = await notificationRepository.listByRecipient(userId);
    const unreadCount = notifications.filter((n) => !n.read).length;
    return { notifications, unreadCount };
  },

  async markAllRead(userId: string) {
    await notificationRepository.markAllRead(userId);
    return { ok: true };
  },

  async markOneRead(notificationId: string, userId: string) {
    const updated = await notificationRepository.markOneRead(notificationId, userId);
    if (!updated) {
      throw new NotFoundError('Notification not found.');
    }
    return { notification: updated };
  },
};
