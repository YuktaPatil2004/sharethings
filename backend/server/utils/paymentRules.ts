import type { PaymentRecord, Rental } from '../types.ts';

export type ExistingPaymentResolution =
  | { kind: 'none' }
  | { kind: 'replay'; payment: PaymentRecord }
  | { kind: 'retry' }
  | { kind: 'conflict' };

export function resolveExistingCheckout(
  payments: PaymentRecord[],
  rentalId: string,
  payerId: string,
  idempotencyKey: string
): ExistingPaymentResolution {
  const matching = payments.filter((payment) => payment.idempotencyKey === idempotencyKey);
  if (matching.length === 0) return { kind: 'none' };
  if (matching.some((payment) => payment.rentalId !== rentalId || payment.payerId !== payerId)) {
    return { kind: 'conflict' };
  }
  const succeeded = matching.find((payment) => payment.status === 'succeeded');
  return succeeded ? { kind: 'replay', payment: succeeded } : { kind: 'retry' };
}

export function isRentalReadyForCheckout(rental: Pick<Rental, 'status'>): boolean {
  return rental.status === 'accepted' || rental.status === 'payment_pending';
}

export function isRefundWithinBalance(amount: number, alreadyRefunded: number, requested: number): boolean {
  if (![amount, alreadyRefunded].every(Number.isFinite) || !isCurrencyAmount(requested)) return false;
  const remainingCents = Math.max(0, Math.round((amount - alreadyRefunded) * 100));
  return Math.round(requested * 100) <= remainingCents;
}

export function isCurrencyAmount(value: number): boolean {
  if (!Number.isFinite(value) || value < 0) return false;
  return Math.abs(Math.round(value * 100) / 100 - value) <= 1e-8;
}
