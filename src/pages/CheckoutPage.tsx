import React, { useEffect, useState } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { formatINR } from '../lib/format';
import type { PaymentRecordItem, RentalItem } from '../types';

export function CheckoutPage({ rentalId }: { rentalId: string }) {
  const { user, navigate, refreshNotificationsCount, signInAsPilotMember } = useAuth();
  const [rental, setRental] = useState<RentalItem | null>(null);
  const [payment, setPayment] = useState<PaymentRecordItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card'>('upi');
  const [upiId, setUpiId] = useState('meera.nair@okicici');
  const [cardNumber, setCardNumber] = useState('•••• •••• •••• 4082');
  const [expiry, setExpiry] = useState('08/29');
  const [cvc, setCvc] = useState('842');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => `checkout-${rentalId}-${Date.now()}`);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    apiRequest<{ rental: RentalItem; payment: PaymentRecordItem | null }>(`/api/rentals/${rentalId}`)
      .then((res) => {
        setRental(res.rental);
        setPayment(res.payment);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Could not load rental checkout.');
      })
      .finally(() => setLoading(false));
  }, [rentalId, user]);

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rental) return;
    setPaying(true);
    setPayError(null);
    try {
      const res = await apiRequest<{ rental: RentalItem; payment: PaymentRecordItem }>('/api/payments/checkout', {
        method: 'POST',
        body: {
          rentalId: rental.id,
          idempotencyKey,
          simulateOutcome: simulateFailure ? 'failed' : 'succeeded',
        },
      });
      setRental(res.rental);
      setPayment(res.payment);
      void refreshNotificationsCount();
    } catch (err) {
      if (err instanceof ApiError) {
        setPayError(err.message);
        setSimulateFailure(false);
        setIdempotencyKey(`checkout-${rentalId}-${Date.now()}`);
      } else {
        setPayError('Payment provider unreachable. Safe retry available.');
      }
    } finally {
      setPaying(false);
    }
  };

  if (!user) {
    return (
      <AppShell variant="contextual" backLabel="Back to My rentals" backPath="/my-rentals">
        <main className="flex-1 max-w-xl w-full mx-auto px-4 py-12 text-center flex flex-col items-center gap-4">
          <h1 className="font-headline text-headline-md text-light-on-surface">Sign in required for checkout</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Verify your borrower session before reviewing itemized charges and confirming payment.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <button
              type="button"
              onClick={() => navigate('/signin')}
              className="rounded-full bg-light-primary px-6 py-2.5 font-label text-label-md text-light-on-primary cursor-pointer"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => void signInAsPilotMember()}
              className="rounded-full bg-light-surface-container-low px-5 py-2.5 font-label text-label-md text-light-primary cursor-pointer"
            >
              Continue as Meera Nair (Pilot Member)
            </button>
          </div>
        </main>
      </AppShell>
    );
  }

  return (
    <AppShell
      variant="contextual"
      backLabel="Back to My rentals"
      backPath="/my-rentals"
      contextRightLabel={rental?.code || 'CHECKOUT'}
    >
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">Confirm &amp; pay</h1>

        {loading ? (
          <div className="h-64 rounded-xl bg-light-surface-container animate-pulse" />
        ) : error || !rental ? (
          <div className="rounded-xl bg-light-error-container p-6 text-light-on-error-container">
            {error || 'Rental not found.'}
          </div>
        ) : (
          <>
            {/* Itemized Summary */}
            <section className="rounded-xl bg-light-surface-container-lowest p-6 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <SafeImage
                  src={rental.listingImage}
                  alt={rental.listingTitle}
                  className="w-20 h-16 rounded-md object-cover bg-light-surface-container-low shrink-0"
                />
                <div className="flex flex-col">
                  <h2 className="font-title text-title-lg text-light-on-surface">{rental.listingTitle}</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {rental.startDate} – {rental.endDate} ({rental.days} {rental.days === 1 ? 'day' : 'days'}) · Lender:{' '}
                    {rental.lenderSummary?.displayName || 'Neighbour'} · {rental.listingLocality}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-4 border-t border-light-outline-variant/40 font-body text-body-md">
                <div className="flex justify-between text-light-on-surface-variant">
                  <span>
                    Rental subtotal ({formatINR(rental.dailyRate)} × {rental.days} days)
                  </span>
                  <span className="font-mono tabular-nums">{formatINR(rental.subtotal)}</span>
                </div>
                <div className="flex justify-between text-light-on-surface-variant">
                  <span>Platform commission &amp; service fee ({Math.round(rental.commissionRate * 100)}%)</span>
                  <span className="font-mono tabular-nums">{formatINR(rental.platformFee)}</span>
                </div>
                <div className="flex justify-between text-light-on-surface-variant">
                  <span>Security deposit</span>
                  <span className="font-mono tabular-nums">{formatINR(rental.securityDeposit)}</span>
                </div>
                <div className="flex justify-between font-title text-title-lg text-light-on-surface pt-2 border-t border-light-outline-variant/40">
                  <span>Total due</span>
                  <span className="font-mono text-light-primary tabular-nums">{formatINR(rental.totalDue)}</span>
                </div>
              </div>
            </section>

            {rental.paymentStatus === 'succeeded' ? (
              <section className="rounded-xl bg-light-tertiary-container/15 p-6 flex flex-col gap-3">
                <div className="flex items-center gap-2 text-light-tertiary">
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    verified
                  </span>
                  <h2 className="font-headline text-headline-sm">
                    Payment confirmed · Receipt #{rental.receiptCode || payment?.receiptCode}
                  </h2>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Exact pickup instructions{rental.exactPickupAddress ? `: ${rental.exactPickupAddress}` : ' are now unlocked in your rental timeline.'}
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('/my-rentals')}
                    className="rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary cursor-pointer"
                  >
                    View rental timeline
                  </button>
                </div>
              </section>
            ) : (
              <form
                onSubmit={(e) => void handleCheckoutSubmit(e)}
                className="rounded-xl bg-light-surface-container-lowest p-6 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col gap-4"
              >
                <h2 className="font-headline text-headline-sm text-light-on-surface">Payment method</h2>

                {payError && (
                  <div className="rounded-lg bg-light-error-container p-4 flex items-start gap-2.5 text-light-on-error-container">
                    <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
                      warning
                    </span>
                    <div className="font-body text-body-sm">
                      <p className="font-label">Payment failed</p>
                      <p>{payError}</p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 rounded-full bg-light-surface-container-low p-1">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    className={`rounded-full py-2 font-label text-label-md transition-colors cursor-pointer ${
                      paymentMethod === 'upi' ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant'
                    }`}
                  >
                    UPI (GPay / PhonePe / BHIM)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`rounded-full py-2 font-label text-label-md transition-colors cursor-pointer ${
                      paymentMethod === 'card' ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant'
                    }`}
                  >
                    RuPay / Visa / Mastercard
                  </button>
                </div>

                {paymentMethod === 'upi' ? (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="upi-id" className="font-label text-label-md text-light-on-surface">
                      UPI ID / VPA
                    </label>
                    <input
                      id="upi-id"
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="name@okicici or mobile@ybl"
                      required
                      className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-mono text-mono-md focus:border-light-primary focus:ring-light-primary"
                    />
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="card-num" className="font-label text-label-md text-light-on-surface">
                        Card number (RuPay / Visa / Mastercard)
                      </label>
                      <input
                        id="card-num"
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        required
                        className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-mono text-mono-md focus:border-light-primary focus:ring-light-primary"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="card-exp" className="font-label text-label-md text-light-on-surface">
                          Expiry
                        </label>
                        <input
                          id="card-exp"
                          type="text"
                          value={expiry}
                          onChange={(e) => setExpiry(e.target.value)}
                          required
                          className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-mono text-mono-md focus:border-light-primary focus:ring-light-primary"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="card-cvc" className="font-label text-label-md text-light-on-surface">
                          CVV
                        </label>
                        <input
                          id="card-cvc"
                          type="text"
                          value={cvc}
                          onChange={(e) => setCvc(e.target.value)}
                          required
                          className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-mono text-mono-md focus:border-light-primary focus:ring-light-primary"
                        />
                      </div>
                    </div>
                  </>
                )}

                <label className="flex items-center gap-2.5 text-body-sm text-light-on-surface-variant cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={simulateFailure}
                    onChange={(e) => setSimulateFailure(e.target.checked)}
                    className="rounded text-light-primary border-light-outline"
                  />
                  <span>Test payment provider failure &amp; safe retry flow</span>
                </label>

                <button
                  type="submit"
                  disabled={paying}
                  className="mt-2 w-full rounded-full bg-light-primary py-3 font-label text-label-lg text-light-on-primary shadow-sm hover:bg-light-primary-container transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {paying ? 'Authorizing payment...' : `Pay ${formatINR(rental.totalDue)} & confirm rental`}
                </button>
              </form>
            )}
          </>
        )}
      </main>
    </AppShell>
  );
}
