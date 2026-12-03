import React, { useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { SafeImage } from '../components/SafeImage';
import { formatINR } from '../lib/format';
import type { RentalItem, SupportCaseItem } from '../types';

export function MyRentalsPage() {
  const { user, navigate, signInAsPilotMember, refreshNotificationsCount } = useAuth();
  const [tab, setTab] = useState<'active' | 'completed' | 'disputes'>('active');
  const [rentals, setRentals] = useState<RentalItem[]>([]);
  const [cases, setCases] = useState<SupportCaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [pickupExceptionRental, setPickupExceptionRental] = useState<RentalItem | null>(null);
  const [exceptionNote, setExceptionNote] = useState('');

  const [reviewRental, setReviewRental] = useState<RentalItem | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const [receiptRental, setReceiptRental] = useState<RentalItem | null>(null);
  const [cancelRental, setCancelRental] = useState<RentalItem | null>(null);

  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [rentRes, caseRes] = await Promise.all([
        apiRequest<{ rentals: RentalItem[] }>('/api/rentals'),
        apiRequest<{ cases: SupportCaseItem[] }>('/api/cases'),
      ]);
      setRentals(rentRes.rentals.filter((r) => r.myRole === 'borrower'));
      setCases(caseRes.cases);
    } catch {
      // handled in UI
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handlePickupAck = async (rental: RentalItem) => {
    try {
      await apiRequest(`/api/rentals/${rental.id}/pickup`, { method: 'POST', body: {} });
      setFeedback(`Pickup acknowledged for ${rental.code}.`);
      await loadData();
      void refreshNotificationsCount();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to record pickup.');
    }
  };

  const handlePickupException = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickupExceptionRental || !exceptionNote.trim()) return;
    try {
      await apiRequest(`/api/rentals/${pickupExceptionRental.id}/pickup`, {
        method: 'POST',
        body: { exceptionNote: exceptionNote.trim() },
      });
      setPickupExceptionRental(null);
      setExceptionNote('');
      setFeedback('Condition exception logged and routed to Operations.');
      setTab('disputes');
      await loadData();
      void refreshNotificationsCount();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to log exception.');
    }
  };

  const handleReturnAck = async (rental: RentalItem) => {
    try {
      await apiRequest(`/api/rentals/${rental.id}/return`, { method: 'POST', body: {} });
      setFeedback(`Return recorded for ${rental.code}.`);
      await loadData();
      void refreshNotificationsCount();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to record return.');
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelRental) return;
    try {
      await apiRequest(`/api/rentals/${cancelRental.id}/cancel`, { method: 'POST', body: {} });
      setFeedback(`Rental ${cancelRental.code} cancelled.`);
      setCancelRental(null);
      await loadData();
      void refreshNotificationsCount();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to cancel rental.');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewRental) return;
    try {
      await apiRequest('/api/reviews', {
        method: 'POST',
        body: { rentalId: reviewRental.id, rating: reviewRating, comment: reviewComment },
      });
      setReviewRental(null);
      setReviewComment('');
      setFeedback('Community review posted.');
      await loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to submit review.');
    }
  };

  if (!user) {
    return (
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-12 text-center flex flex-col items-center gap-4">
        <span className="material-symbols-outlined text-[40px] text-light-primary" aria-hidden="true">
          receipt_long
        </span>
        <h1 className="font-headline text-headline-md text-light-on-surface">Sign in to view your rentals</h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
          Track rental requests, complete itemized checkout, and acknowledge pickup or return handovers.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <button
            type="button"
            onClick={() => navigate('/signin')}
            className="rounded-full bg-light-primary px-6 py-2.5 font-label text-label-md text-light-on-primary cursor-pointer"
          >
            Sign in or register
          </button>
          <button
            type="button"
            onClick={() => void signInAsPilotMember()}
            className="rounded-full bg-light-surface-container-low px-5 py-2.5 font-label text-label-md text-light-primary hover:bg-light-surface-variant cursor-pointer"
          >
            Sign in as Meera Nair (Pilot Member)
          </button>
        </div>
      </main>
    );
  }

  const activeRentals = rentals.filter((r) =>
    ['requested', 'accepted', 'payment_pending', 'confirmed', 'ready_for_pickup', 'picked_up', 'due', 'overdue', 'returned'].includes(
      r.status
    )
  );
  const completedRentals = rentals.filter((r) => ['completed', 'cancelled', 'declined'].includes(r.status));

  const formatStatusLabel = (r: RentalItem) => {
    switch (r.status) {
      case 'requested':
        return 'Requested · Awaiting lender decision';
      case 'payment_pending':
      case 'accepted':
        return 'Accepted · Payment pending';
      case 'confirmed':
      case 'ready_for_pickup':
        return 'Confirmed · Ready for pickup';
      case 'picked_up':
        return `Picked up · Due ${r.endDate}`;
      case 'due':
        return `Due soon · ${r.endDate}`;
      case 'overdue':
        return `Overdue · Was due ${r.endDate}`;
      case 'returned':
        return 'Returned · Pending lender check';
      case 'completed':
        return `Completed · ${r.endDate}`;
      case 'cancelled':
        return 'Cancelled';
      case 'declined':
        return 'Declined';
      default:
        return r.status;
    }
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">My rentals</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Track request approvals, complete itemized checkout, and record pickup or return handovers.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-light-surface-container-low p-1 rounded-full self-start sm:self-auto" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'active'}
            onClick={() => setTab('active')}
            className={`rounded-full px-4 py-1.5 font-label text-label-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'active'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Active ({activeRentals.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'completed'}
            onClick={() => setTab('completed')}
            className={`rounded-full px-4 py-1.5 font-label text-label-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'completed'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Completed ({completedRentals.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'disputes'}
            onClick={() => setTab('disputes')}
            className={`rounded-full px-4 py-1.5 font-label text-label-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'disputes'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Support cases ({cases.length})
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg bg-light-tertiary-container/15 px-4 py-3 flex items-center justify-between gap-4 text-light-tertiary font-label text-label-md">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="hover:underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-lg bg-light-surface-container animate-pulse" />
      ) : tab === 'active' ? (
        <section className="flex flex-col gap-4">
          {activeRentals.length === 0 ? (
            <div className="rounded-lg bg-light-surface-container-lowest p-10 text-center flex flex-col items-center gap-3 shadow-[0_2px_12px_rgba(28,27,29,0.05)]">
              <h2 className="font-headline text-headline-sm text-light-on-surface">No active rentals right now</h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Browse nearby tools, cameras, camping gear, and event items to send your next request.
              </p>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary cursor-pointer"
              >
                Browse listings
              </button>
            </div>
          ) : (
            activeRentals.map((r) => {
              const stepAccepted = r.status !== 'requested';
              const stepPaid = r.paymentStatus === 'succeeded';
              const stepPicked = ['picked_up', 'due', 'overdue', 'returned'].includes(r.status);
              const stepReturned = r.status === 'returned';

              return (
                <article
                  key={r.id}
                  className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col gap-5"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <SafeImage
                        src={r.listingImage}
                        alt={r.listingTitle}
                        className="w-20 h-16 rounded-md object-cover bg-light-surface-container-low shrink-0"
                      />
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-label text-label-sm ${
                              r.status === 'overdue'
                                ? 'text-light-error'
                                : stepPaid
                                  ? 'text-light-tertiary'
                                  : 'text-light-secondary'
                            }`}
                          >
                            {formatStatusLabel(r)}
                          </span>
                          <span aria-hidden="true" className="text-light-outline">·</span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">{r.code}</span>
                        </div>
                        <h2 className="font-title text-title-lg text-light-on-surface">{r.listingTitle}</h2>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {r.exactPickupAddress
                            ? `Pickup confirmed: ${r.exactPickupAddress} · Lender: ${r.lenderSummary?.displayName || 'Neighbour'}`
                            : `${r.startDate} – ${r.endDate} (${r.days} days) · Lender: ${r.lenderSummary?.displayName || 'Neighbour'} · ${r.listingLocality}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-mono-md text-light-primary tabular-nums">{formatINR(r.totalDue)} total</span>
                      {r.status === 'payment_pending' && (
                        <button
                          type="button"
                          onClick={() => navigate(`/checkout/${r.id}`)}
                          className="rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary hover:bg-light-primary-container transition-colors cursor-pointer"
                        >
                          Pay &amp; confirm
                        </button>
                      )}
                      {r.status === 'confirmed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handlePickupAck(r)}
                            className="rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary hover:bg-light-primary-container transition-colors cursor-pointer"
                          >
                            Acknowledge pickup
                          </button>
                          <button
                            type="button"
                            onClick={() => setPickupExceptionRental(r)}
                            className="rounded-full bg-light-surface-container px-4 py-2.5 font-label text-label-md text-light-error hover:bg-light-error-container/40 transition-colors cursor-pointer"
                          >
                            Condition issue
                          </button>
                        </>
                      )}
                      {['picked_up', 'due', 'overdue'].includes(r.status) && (
                        <button
                          type="button"
                          onClick={() => void handleReturnAck(r)}
                          className="rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary hover:bg-light-primary-container transition-colors cursor-pointer"
                        >
                          Acknowledge return
                        </button>
                      )}
                      {['requested', 'payment_pending', 'confirmed'].includes(r.status) && (
                        <button
                          type="button"
                          onClick={() => setCancelRental(r)}
                          className="rounded-full bg-light-surface-container px-4 py-2.5 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-high transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate(`/support?rentalId=${r.id}`)}
                        className="rounded-full bg-light-surface-container px-4 py-2.5 font-label text-label-md text-light-error hover:bg-light-error-container/40 transition-colors cursor-pointer"
                      >
                        Report issue
                      </button>
                    </div>
                  </div>

                  {/* 5-step Lifecycle Timeline */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-4 border-t border-light-outline-variant/40">
                    <div className="flex items-center gap-2 text-light-tertiary">
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>
                      <span className="font-label text-label-sm">Requested</span>
                    </div>
                    <div className={`flex items-center gap-2 ${stepAccepted ? 'text-light-tertiary' : 'text-light-secondary'}`}>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {stepAccepted ? 'check_circle' : 'pending'}
                      </span>
                      <span className="font-label text-label-sm">Accepted</span>
                    </div>
                    <div
                      className={`flex items-center gap-2 ${
                        stepPaid ? 'text-light-tertiary' : stepAccepted ? 'text-light-secondary' : 'text-light-on-surface-variant'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {stepPaid ? 'check_circle' : stepAccepted ? 'pending' : 'radio_button_unchecked'}
                      </span>
                      <span className="font-label text-label-sm">{stepPaid ? 'Paid' : 'Payment'}</span>
                    </div>
                    <div
                      className={`flex items-center gap-2 ${
                        stepPicked ? 'text-light-tertiary' : stepPaid ? 'text-light-secondary' : 'text-light-on-surface-variant'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {stepPicked ? 'check_circle' : stepPaid ? 'pending' : 'radio_button_unchecked'}
                      </span>
                      <span className="font-label text-label-sm">Pickup</span>
                    </div>
                    <div
                      className={`flex items-center gap-2 ${
                        stepReturned ? 'text-light-tertiary' : stepPicked ? 'text-light-secondary' : 'text-light-on-surface-variant'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {stepReturned ? 'check_circle' : stepPicked ? 'pending' : 'radio_button_unchecked'}
                      </span>
                      <span className="font-label text-label-sm">Return</span>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
      ) : tab === 'completed' ? (
        <section className="flex flex-col gap-4">
          {completedRentals.length === 0 ? (
            <div className="rounded-lg bg-light-surface-container-lowest p-10 text-center text-light-on-surface-variant">
              No completed or closed rentals yet.
            </div>
          ) : (
            completedRentals.map((r) => (
              <article
                key={r.id}
                className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <SafeImage
                    src={r.listingImage}
                    alt={r.listingTitle}
                    className="w-20 h-16 rounded-md object-cover bg-light-surface-container-low shrink-0"
                  />
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {formatStatusLabel(r)} · <span className="font-mono">{r.code}</span>
                    </span>
                    <h2 className="font-title text-title-lg text-light-on-surface">{r.listingTitle}</h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {r.paymentStatus === 'succeeded'
                        ? `Paid ${formatINR(r.totalDue)} (Receipt #${r.receiptCode || 'N/A'})`
                        : r.refundAmount > 0
                          ? `Refunded ${formatINR(r.refundAmount)}`
                          : 'Closed without charge'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {r.paymentStatus === 'succeeded' && (
                    <button
                      type="button"
                      onClick={() => setReceiptRental(r)}
                      className="rounded-full bg-light-surface-container-low px-4 py-2 font-label text-label-md text-light-primary hover:bg-light-surface-variant transition-colors cursor-pointer"
                    >
                      View receipt
                    </button>
                  )}
                  {r.status === 'completed' && !r.hasReviewed && (
                    <button
                      type="button"
                      onClick={() => setReviewRental(r)}
                      className="rounded-full bg-light-primary px-5 py-2 font-label text-label-md text-light-on-primary hover:bg-light-primary-container transition-colors cursor-pointer"
                    >
                      Leave review
                    </button>
                  )}
                  {r.hasReviewed && (
                    <span className="font-label text-label-md text-light-tertiary">Review submitted</span>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      ) : (
        <section className="flex flex-col gap-4">
          {cases.map((c) => (
            <article
              key={c.id}
              className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-label text-label-sm ${
                      c.status === 'resolved' ? 'text-light-tertiary' : 'text-light-error'
                    }`}
                  >
                    {c.status.toUpperCase()}
                  </span>
                  <span aria-hidden="true" className="text-light-outline">·</span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">{c.code}</span>
                </div>
                <h2 className="font-title text-title-lg text-light-on-surface">{c.category}</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">{c.description}</p>
                {c.resolutionNote && (
                  <p className="font-body text-body-sm text-light-tertiary mt-1">
                    Resolution: {c.resolutionNote}
                    {c.refundIssued > 0 ? ` · ${formatINR(c.refundIssued)} refund issued` : ''}
                  </p>
                )}
              </div>
            </article>
          ))}
          <button
            type="button"
            onClick={() => navigate('/support')}
            className="self-start rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary cursor-pointer"
          >
            Open new support case
          </button>
        </section>
      )}

      {/* Cancel Rental Policy Preview Modal */}
      {cancelRental && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-light-surface-container-lowest p-6 shadow-xl flex flex-col gap-4">
            <h3 className="font-headline text-headline-sm text-light-on-surface">Cancel rental {cancelRental.code}?</h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {cancelRental.paymentStatus === 'succeeded'
                ? `Cancelling before handover refunds ${formatINR(cancelRental.totalDue - cancelRental.platformFee)} and retains the ${formatINR(cancelRental.platformFee)} service fee.`
                : 'Cancellation before payment incurs ₹0.00 fee. The lender will be notified immediately.'}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancelRental(null)}
                className="rounded-full bg-light-surface-container px-4 py-2 font-label text-label-md text-light-on-surface cursor-pointer"
              >
                Keep rental
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCancel()}
                className="rounded-full bg-light-error px-5 py-2 font-label text-label-md text-light-on-error cursor-pointer"
              >
                Confirm cancellation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pickup Condition Exception Modal */}
      {pickupExceptionRental && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/50 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) => void handlePickupException(e)}
            className="w-full max-w-md rounded-xl bg-light-surface-container-lowest p-6 shadow-xl flex flex-col gap-4"
          >
            <h3 className="font-headline text-headline-sm text-light-on-surface">
              Dispute condition at pickup · {pickupExceptionRental.code}
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Pickup will not complete automatically. Describe the discrepancy to open an Operations review case.
            </p>
            <textarea
              rows={3}
              required
              value={exceptionNote}
              onChange={(e) => setExceptionNote(e.target.value)}
              placeholder="e.g. Missing battery charger or visible housing crack..."
              className="rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2 font-body text-body-md"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPickupExceptionRental(null)}
                className="rounded-full bg-light-surface-container px-4 py-2 font-label text-label-md cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                className="rounded-full bg-light-error px-5 py-2 font-label text-label-md text-light-on-error cursor-pointer"
              >
                Log pickup exception
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Receipt Modal */}
      {receiptRental && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-light-surface-container-lowest p-6 shadow-xl flex flex-col gap-4">
            <h3 className="font-headline text-headline-sm text-light-on-surface">
              Payment Receipt · #{receiptRental.receiptCode}
            </h3>
            <div className="flex flex-col gap-2 font-body text-body-md text-light-on-surface-variant">
              <div className="flex justify-between">
                <span>{receiptRental.listingTitle} ({receiptRental.days} days)</span>
                <span className="font-mono">{formatINR(receiptRental.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Platform fee ({Math.round(receiptRental.commissionRate * 100)}%)</span>
                <span className="font-mono">{formatINR(receiptRental.platformFee)}</span>
              </div>
              <div className="flex justify-between font-title text-title-md text-light-on-surface pt-2 border-t border-light-outline-variant/40">
                <span>Total paid</span>
                <span className="font-mono text-light-primary">{formatINR(receiptRental.totalDue)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReceiptRental(null)}
              className="self-end rounded-full bg-light-primary px-5 py-2 font-label text-label-md text-light-on-primary cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewRental && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/50 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) => void handleSubmitReview(e)}
            className="w-full max-w-md rounded-xl bg-light-surface-container-lowest p-6 shadow-xl flex flex-col gap-4"
          >
            <h3 className="font-headline text-headline-sm text-light-on-surface">
              Review {reviewRental.lenderSummary?.displayName || 'Lender'}
            </h3>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  className={`px-3 py-1.5 rounded-full font-mono text-mono-md cursor-pointer ${
                    reviewRating >= star ? 'bg-light-primary text-light-on-primary' : 'bg-light-surface-container'
                  }`}
                >
                  {star} ★
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share how handover, condition, and communication went..."
              className="rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2 font-body text-body-md"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewRental(null)}
                className="rounded-full bg-light-surface-container px-4 py-2 font-label text-label-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-light-primary px-5 py-2 font-label text-label-md text-light-on-primary cursor-pointer"
              >
                Submit review
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
