import React, { useEffect, useState } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { formatINR, formatINRWhole } from '../lib/format';
import type { ListingItem, RentalItem } from '../types';

interface ListingDetailResponse {
  listing: ListingItem;
  bookedRanges: { startDate: string; endDate: string }[];
  lenderReviews: { id: string; rating: number; comment: string; reviewerName: string; createdAt: string }[];
  commissionRate: number;
}

export function ListingDetailPage({ listingId }: { listingId: string }) {
  const { user, savedIds, toggleSavedListing, navigate, signInAsPilotMember, refreshNotificationsCount } = useAuth();
  const [data, setData] = useState<ListingDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [startDate, setStartDate] = useState('2026-12-06');
  const [days, setDays] = useState(2);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdRental, setCreatedRental] = useState<RentalItem | null>(null);
  const [idempotencyKey] = useState(() => `req-${listingId}-${Date.now()}`);
  const [showLenderModal, setShowLenderModal] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<ListingDetailResponse>(`/api/listings/${listingId}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load listing.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [listingId]);

  const isSaved = savedIds.includes(listingId);

  const handleRequestRental = async () => {
    if (!data) return;
    setSubmitError(null);

    if (!user) {
      navigate('/signin');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ rental: RentalItem }>('/api/rentals', {
        method: 'POST',
        body: {
          listingId: data.listing.id,
          startDate,
          days,
          idempotencyKey,
        },
      });
      setCreatedRental(res.rental);
      void refreshNotificationsCount();
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError('Could not submit request. Please retry.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <AppShell variant="contextual" backLabel="Back to Browse" backPath="/">
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
          <div className="h-96 rounded-xl bg-light-surface-container animate-pulse" />
        </main>
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell variant="contextual" backLabel="Back to Browse" backPath="/">
        <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-12 text-center flex flex-col items-center gap-4">
          <h1 className="font-headline text-headline-md text-light-on-surface">Listing unavailable</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">{error || 'This item could not be found.'}</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary cursor-pointer"
          >
            Back to Browse
          </button>
        </main>
      </AppShell>
    );
  }

  const { listing, bookedRanges, lenderReviews, commissionRate } = data;
  const subtotal = listing.pricePerDay * days;
  const fee = Math.round(subtotal * commissionRate * 100) / 100;
  const deposit = listing.securityDeposit || 0;
  const total = Math.round((subtotal + fee + deposit) * 100) / 100;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Contextual Detail Header */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-label text-label-lg text-light-on-surface hover:bg-light-surface-container transition-colors whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Browse</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleSavedListing(listing.id)}
              className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container-low px-4 py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-variant transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {isSaved ? 'favorite' : 'favorite_border'}
              </span>
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate(`/support?listingId=${listing.id}`)}
              className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container-low px-4 py-2 font-label text-label-md text-light-error hover:bg-light-error-container/40 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                flag
              </span>
              <span>Report listing</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Detail Split */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8 items-start">
        <div className="flex flex-col gap-6">
          <div className="rounded-xl overflow-hidden bg-light-surface-container-low aspect-[16/10] shadow-[0_2px_12px_rgba(28,27,29,0.05)]">
            <SafeImage src={listing.imageUrl} alt={listing.title} className="w-full h-full object-cover" />
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 font-label text-label-md">
              <span className="text-light-primary">{listing.categoryLabel}</span>
              <span aria-hidden="true" className="text-light-outline">·</span>
              <span className="text-light-secondary">{listing.condition}</span>
              <span aria-hidden="true" className="text-light-outline">·</span>
              <span className="text-light-tertiary">{listing.availabilityLabel}</span>
            </div>
            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
              {listing.title}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[18px] text-light-secondary" aria-hidden="true">
                location_on
              </span>
              <span>
                {listing.locality} · ~{listing.distanceMiles.toFixed(1)} km away (Exact pickup address shared after payment)
              </span>
            </p>
          </div>

          <section className="rounded-lg bg-light-surface-container-lowest p-6 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm text-light-on-surface">What is included &amp; terms</h2>
            <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">{listing.description}</p>
            {listing.rentalTerms && (
              <p className="font-body text-body-md text-light-on-surface bg-light-surface-container-low rounded-md p-3">
                Owner terms: {listing.rentalTerms}
              </p>
            )}
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-light-outline-variant/40 font-body text-body-md text-light-on-surface">
              {listing.includedAccessories.map((acc) => (
                <li key={acc} className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-light-tertiary" aria-hidden="true">
                    check_circle
                  </span>
                  <span>{acc}</span>
                </li>
              ))}
            </ul>
            {(bookedRanges.length > 0 || listing.blockedDates.length > 0) && (
              <div className="pt-3 border-t border-light-outline-variant/40 text-body-sm text-light-on-surface-variant">
                <span className="font-label text-light-on-surface">Reserved / unavailable dates: </span>
                <span className="font-mono">
                  {[
                    ...bookedRanges.map((r) => `${r.startDate} to ${r.endDate}`),
                    ...listing.blockedDates,
                  ].join(', ')}
                </span>
              </div>
            )}
          </section>

          {/* Lender Card */}
          {listing.lender && (
            <section className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-lg shrink-0">
                  {listing.lender.avatarInitials}
                </div>
                <div className="flex flex-col">
                  <span className="font-title text-title-md text-light-on-surface">
                    {listing.lender.displayName} · {listing.lender.verified ? 'Verified neighbour' : 'Community member'}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {listing.lender.rating.toFixed(1)} rating · {listing.lender.completedRentalsCount} completed rentals ·{' '}
                    {listing.lender.responseTimeLabel}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLenderModal(true)}
                className="rounded-full bg-light-surface-container-low px-4 py-2 font-label text-label-md text-light-primary hover:bg-light-surface-variant transition-colors shrink-0 self-start sm:self-auto cursor-pointer"
              >
                View profile
              </button>
            </section>
          )}
        </div>

        {/* Right: Sticky Booking & Itemized Quote Box */}
        <aside className="lg:sticky lg:top-24 rounded-xl bg-light-surface-container-lowest p-6 shadow-[0_4px_20px_rgba(28,27,29,0.08)] flex flex-col gap-5">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="font-mono text-headline-md text-light-primary tabular-nums">
                {formatINRWhole(listing.pricePerDay)}
              </span>
              <span className="font-body text-body-md text-light-on-surface-variant"> / day</span>
            </div>
            <span className="font-label text-label-md text-light-tertiary">
              {deposit > 0 ? `${formatINR(deposit)} refundable deposit` : 'No security deposit'}
            </span>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="detail-start-date" className="font-label text-label-md text-light-on-surface">
                Pickup date
              </label>
              <input
                id="detail-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="detail-days" className="font-label text-label-md text-light-on-surface">
                Duration
              </label>
              <select
                id="detail-days"
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              >
                <option value={1}>1 day</option>
                <option value={2}>2 days</option>
                <option value={3}>3 days</option>
                <option value={5}>5 days</option>
                <option value={7}>7 days</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-3 border-t border-light-outline-variant/40 font-body text-body-md">
            <div className="flex justify-between text-light-on-surface-variant">
              <span>
                {formatINR(listing.pricePerDay)} × {days} {days === 1 ? 'day' : 'days'}
              </span>
              <span className="font-mono tabular-nums">{formatINR(subtotal)}</span>
            </div>
            <div className="flex justify-between text-light-on-surface-variant">
              <span>Platform service fee ({Math.round(commissionRate * 100)}%)</span>
              <span className="font-mono tabular-nums">{formatINR(fee)}</span>
            </div>
            {deposit > 0 && (
              <div className="flex justify-between text-light-on-surface-variant">
                <span>Refundable deposit</span>
                <span className="font-mono tabular-nums">{formatINR(deposit)}</span>
              </div>
            )}
            <div className="flex justify-between font-title text-title-md text-light-on-surface pt-2 border-t border-light-outline-variant/40">
              <span>Total</span>
              <span className="font-mono text-light-primary tabular-nums">{formatINR(total)}</span>
            </div>
          </div>

          {submitError && (
            <div className="rounded-lg bg-light-error-container p-3 font-body text-body-sm text-light-on-error-container">
              {submitError}
            </div>
          )}

          {!createdRental ? (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={submitting || listing.ownerId === user?.id}
                onClick={() => void handleRequestRental()}
                className="w-full rounded-full bg-light-primary py-3 font-label text-label-lg text-light-on-primary shadow-sm hover:bg-light-primary-container transition-colors disabled:opacity-50 cursor-pointer"
              >
                {listing.ownerId === user?.id
                  ? 'This is your listing'
                  : submitting
                    ? 'Sending request...'
                    : user
                      ? 'Request rental'
                      : 'Sign in to request rental'}
              </button>
              {!user && (
                <button
                  type="button"
                  onClick={() => void signInAsPilotMember()}
                  className="w-full rounded-full bg-light-surface-container-low py-2.5 font-label text-label-md text-light-primary hover:bg-light-surface-variant transition-colors cursor-pointer"
                >
                  Quick sign in as Meera Nair (Pilot Member)
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-lg bg-light-tertiary-container/15 p-4 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-light-tertiary font-label text-label-md">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  check_circle
                </span>
                <span>Request sent · {createdRental.code}</span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                The lender has been notified. You will only pay after they accept your dates.
              </p>
              <button
                type="button"
                onClick={() => navigate('/my-rentals')}
                className="self-start font-label text-label-md text-light-primary hover:underline cursor-pointer"
              >
                Track in My rentals →
              </button>
            </div>
          )}
        </aside>
      </main>

      {/* Privacy-safe Public Lender Profile Modal */}
      {showLenderModal && listing.lender && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-light-surface-container-lowest p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-lg">
                  {listing.lender.avatarInitials}
                </div>
                <div>
                  <h2 className="font-headline text-headline-sm text-light-on-surface">{listing.lender.displayName}</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {listing.lender.locality} · {listing.lender.rating.toFixed(1)} rating ({listing.lender.completedRentalsCount} rentals)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLenderModal(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Privacy protection: Phone, email, and exact street address remain hidden until a rental is accepted and paid.
            </p>
            <div className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant/40">
              <h3 className="font-title text-title-md text-light-on-surface">Recent neighbour reviews</h3>
              {lenderReviews.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Verified pilot lender with {listing.lender.completedRentalsCount} completed local handovers.
                </p>
              ) : (
                lenderReviews.map((rv) => (
                  <div key={rv.id} className="rounded-md bg-light-surface-container-low p-3">
                    <div className="flex justify-between font-label text-label-sm text-light-on-surface">
                      <span>{rv.reviewerName}</span>
                      <span className="font-mono text-light-primary">{rv.rating}/5 ★</span>
                    </div>
                    {rv.comment && <p className="font-body text-body-sm text-light-on-surface-variant mt-1">{rv.comment}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
