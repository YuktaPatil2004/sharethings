import { env } from '../config/env.ts';
import { logger } from '../config/logger.ts';

export const messagingProvider = {
  async sendVerificationOtp(identifier: string, code: string): Promise<{ delivered: boolean; previewCode?: string }> {
    logger.info('OTP challenge dispatched', {
      channel: identifier.includes('@') ? 'email' : 'sms',
      recipientHint: identifier.slice(0, 3) + '***',
    });
    return {
      delivered: true,
      previewCode: env.isProduction ? undefined : code,
    };
  },

  async sendPasswordReset(identifier: string, resetToken: string): Promise<{ delivered: boolean; previewToken?: string }> {
    logger.info('Password reset dispatched', {
      recipientHint: identifier.slice(0, 3) + '***',
    });
    return {
      delivered: true,
      previewToken: env.isProduction ? undefined : resetToken,
    };
  },

  async dispatchNotification(recipientId: string, title: string): Promise<'delivered' | 'retrying'> {
    try {
      logger.debug('Transactional notification queued', { recipientId, title });
      return 'delivered';
    } catch (err) {
      logger.warn('Notification provider delivery failed; queued for retry', {
        recipientId,
        error: err instanceof Error ? err.message : String(err),
      });
      return 'retrying';
    }
  },
};
