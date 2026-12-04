import { env } from '../config/env.ts';
import { logger } from '../config/logger.ts';

export function assertEmailDeliveryConfigured(): void {
  if (!env.isProduction) return;
  if (!env.resendApiKey || !env.emailFrom) {
    throw new Error('Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM.');
  }
}

export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  const recipient = to.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    throw new Error('Verification codes can only be delivered to an email address.');
  }

  if (!env.resendApiKey || !env.emailFrom) {
    if (env.isProduction) assertEmailDeliveryConfigured();
    logger.info('Email delivery is not configured; development preview remains enabled.');
    return false;
  }

  let response: Response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: env.emailFrom, to: [recipient], subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error('Could not reach the email provider. Check the Render service logs and try again.');
  }

  if (!response.ok) {
    logger.error('Email provider rejected a message', { status: response.status });
    throw new Error(`Email provider rejected the message (HTTP ${response.status}). Check your Resend key and verified sender.`);
  }

  return true;
}
