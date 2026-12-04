import crypto from 'node:crypto';
import { env } from '../config/env.ts';
import { signHmacHex, timingSafeEqualText } from '../utils/crypto.ts';

export interface PaymentGatewayChargeResult {
  providerCode: string;
  providerReference: string;
  status: 'succeeded' | 'failed' | 'pending';
  failureReason?: string;
}

export const paymentProvider = {
  async authorizeAndCapture(input: {
    rentalId: string;
    amount: number;
    simulateOutcome?: string;
  }): Promise<PaymentGatewayChargeResult> {
    const ref = `PAY-${Math.floor(8820 + crypto.randomInt(0, 1100))}`;
    if (!env.isProduction && input.simulateOutcome === 'failed') {
      return {
        providerCode: 'razorpay_upi_pilot',
        providerReference: ref,
        status: 'failed',
        failureReason: 'Provider declined authorization',
      };
    }
    if (!env.isProduction && input.simulateOutcome === 'pending') {
      return {
        providerCode: 'razorpay_upi_pilot',
        providerReference: ref,
        status: 'pending',
      };
    }
    return {
      providerCode: 'razorpay_upi_pilot',
      providerReference: ref,
      status: 'succeeded',
    };
  },

  verifyWebhookSignature(rawPayload: string, providedSignature: string | undefined): boolean {
    if (!providedSignature) return false;
    const expected = signHmacHex(rawPayload, env.paymentWebhookSecret);
    return timingSafeEqualText(providedSignature.trim(), expected);
  },
};
