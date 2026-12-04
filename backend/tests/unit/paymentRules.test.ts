import assert from 'node:assert/strict';
import test from 'node:test';
import type { PaymentRecord } from '../../server/types.ts';
import { isCurrencyAmount, isRefundWithinBalance, isRentalReadyForCheckout, resolveExistingCheckout } from '../../server/utils/paymentRules.ts';

function payment(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
  return {
    id: 'pay-1',
    reference: 'PAY-1',
    receiptCode: 'RCP-1',
    rentalId: 'rental-a',
    payerId: 'borrower-a',
    amount: 100,
    commissionAmount: 10,
    commissionRate: 0.1,
    ruleVersion: 'v1',
    status: 'succeeded',
    providerCode: 'pilot',
    idempotencyKey: 'key-a',
    refundAmount: 0,
    refundReason: null,
    createdAt: '2026-12-04T00:00:00.000Z',
    ...overrides,
  };
}

test('checkout idempotency replay is limited to the same rental and payer', () => {
  const succeededPayment = payment();
  assert.deepEqual(resolveExistingCheckout([succeededPayment], 'rental-a', 'borrower-a', 'key-a'), {
    kind: 'replay',
    payment: succeededPayment,
  });
  assert.deepEqual(resolveExistingCheckout([succeededPayment], 'rental-b', 'borrower-b', 'key-a'), {
    kind: 'conflict',
  });
  assert.deepEqual(resolveExistingCheckout([], 'rental-a', 'borrower-a', 'new-key'), { kind: 'none' });
});

test('a failed checkout can be retried while successful checkout remains idempotent', () => {
  assert.equal(
    resolveExistingCheckout([payment({ status: 'failed' })], 'rental-a', 'borrower-a', 'key-a').kind,
    'retry'
  );
  const captured = [payment({ status: 'failed' }), payment({ id: 'pay-2', status: 'succeeded' })];
  assert.equal(resolveExistingCheckout(captured, 'rental-a', 'borrower-a', 'key-a').kind, 'replay');
});

test('checkout only accepts rentals awaiting payment', () => {
  assert.equal(isRentalReadyForCheckout({ status: 'accepted' }), true);
  assert.equal(isRentalReadyForCheckout({ status: 'payment_pending' }), true);
  assert.equal(isRentalReadyForCheckout({ status: 'requested' }), false);
  assert.equal(isRentalReadyForCheckout({ status: 'cancelled' }), false);
});

test('refund amount is valid currency and cannot exceed the unrefunded balance', () => {
  assert.equal(isCurrencyAmount(12.34), true);
  assert.equal(isCurrencyAmount(12.345), false);
  assert.equal(isCurrencyAmount(-1), false);
  assert.equal(isRefundWithinBalance(100, 25, 75), true);
  assert.equal(isRefundWithinBalance(100, 25, 75.01), false);
});
