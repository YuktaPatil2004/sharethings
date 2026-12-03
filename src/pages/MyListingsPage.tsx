import React, { useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { SafeImage } from '../components/SafeImage';
import { formatINR, formatINRWhole } from '../lib/format';
import type { ListingItem, RentalItem } from '../types';

interface MyListingsResponse {
  listings: ListingItem[];
  incomingRequests: RentalItem[];
  earnings: {
    eligiblePayout: number;
    pendingSettlement: number;
    completedRentals: number;
  };
}

export function MyListingsPage() {
  const { user, navigate, signInAsPilotMember, refreshNotificationsCount } = useAuth();
  const [data, setData] = useState<MyListingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [blockDatesListing, setBlockDatesListing] = useState<ListingItem | null>(null);
  const [newBlockedDate, setNewBlockedDate] = useState('');
  const [editListing, setEditListing] = useState<ListingItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editLocality, setEditLocality] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editAvailabilityLabel, setEditAvailabilityLabel] = useState('');
  const [editStatus, setEditStatus] = useState<'published' | 'paused' | 'review' | 'rejected'>('published');
  const [editPrice, setEditPrice] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<MyListingsResponse>('/api/my-listings');
      setData(res);
    } catch {
      // handled in UI
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDecision = async (rentalId: string, decision: 'accept' | 'decline') => {
    try {
      await apiRequest(`/api/rentals/${rentalId}/decision`, {
        method: 'POST',
        body: { decision },
      });
      setFeedback(decision === 'accept' ? 'Rental request accepted. Borrower notified for payment.' : 'Rental request declined.');
      await loadData();
      void refreshNotificationsCount();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to process decision.');
    }
  };

  const handleLenderAck = async (rentalId: string, action: 'pickup' | 'return') => {
    try {
      await apiRequest(`/api/rentals/${rentalId}/${action}`, { method: 'POST', body: {} });
      setFeedback(action === 'pickup' ? 'Handover acknowledged.' : 'Return confirmed and rental completed.');
      await loadData();
      void refreshNotificationsCount();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update handover.');
    }
  };

  const handleToggleListingStatus = async (listing: ListingItem) => {
    const nextStatus = listing.status === 'paused' ? 'published' : 'paused';
    try {
      await apiRequest(`/api/listings/${listing.id}`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      setFeedback(`${listing.title} is now ${nextStatus === 'published' ? 'Active' : 'Paused'}.`);
      await loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update listing status.');
    }
  };

  const handleAddBlockedDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockDatesListing || !newBlockedDate) return;
    const updated = Array.from(new Set([...blockDatesListing.blockedDates, newBlockedDate])).sort();
    try {
      await apiRequest(`/api/listings/${blockDatesListing.id}`, {
        method: 'PATCH',
        body: { blockedDates: updated },
      });
      setBlockDatesListing({ ...blockDatesListing, blockedDates: updated });
      setNewBlockedDate('');
      await loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to block date.');
    }
  };

  const handleRemoveBlockedDate = async (dateStr: string) => {
    if (!blockDatesListing) return;
    const updated = blockDatesListing.blockedDates.filter((d) => d !== dateStr);
    try {
      await apiRequest(`/api/listings/${blockDatesListing.id}`, {
        method: 'PATCH',
        body: { blockedDates: updated },
      });
      setBlockDatesListing({ ...blockDatesListing, blockedDates: updated });
      await loadData();
    } catch {
      // ignore
    }
  };

  const openEditModal = (lst: ListingItem) => {
    setEditListing(lst);
    setEditTitle(lst.title);
    setEditLocality(lst.locality);
    setEditAddress(lst.exactPickupAddress || '');
    setEditAvailabilityLabel(lst.availabilityLabel || 'Available today');
    setEditStatus(
      lst.status === 'paused' || lst.status === 'review' || lst.status === 'rejected'
        ? lst.status
        : 'published'
    );
    setEditPrice(String(lst.pricePerDay));
    setEditError(null);
  };

  const handleSaveListingEdits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editListing) return;
    setEditSaving(true);
    setEditError(null);
    try {
      const payload: Record<string, unknown> = {
        title: editTitle.trim(),
        locality: editLocality.trim(),
        exactPickupAddress: editAddress.trim(),
        availabilityLabel: editAvailabilityLabel.trim(),
        pricePerDay: Number(editPrice),
      };
      if (editListing.status === 'published' || editListing.status === 'paused') {
        payload.status = editStatus;
      }
      await apiRequest(`/api/listings/${editListing.id}`, {
        method: 'PATCH',
        body: payload,
      });
      setFeedback(`Updated location & status for "${editTitle.trim()}".`);
      setEditListing(null);
      await loadData();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to save listing changes.');
    } finally {
      setEditSaving(false);
    }
  };

  if (!user) {
    return (
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-12 text-center flex flex-col items-center gap-4">
        <span className="material-symbols-outlined text-[40px] text-light-primary" aria-hidden="true">
          inventory_2
        </span>
        <h1 className="font-headline text-headline-md text-light-on-surface">Sign in to manage your listings</h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
          Approve incoming rental requests, manage availability dates, and view lender payouts.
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

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">
            My listings &amp; requests
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Review incoming borrower requests, manage availability, and track lender payouts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/create-listing')}
          className="inline-flex items-center gap-2 rounded-full bg-light-primary px-5 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm hover:bg-light-primary-container transition-colors self-start sm:self-auto cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          <span>New listing</span>
        </button>
      </div>

      {feedback && (
        <div className="rounded-lg bg-light-tertiary-container/15 px-4 py-3 flex items-center justify-between text-light-tertiary font-label text-label-md">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="hover:underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Payout Metrics Row */}
      <section aria-label="Lender earnings summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">Eligible for payout</span>
          <span className="font-mono text-headline-md text-light-primary tabular-nums">
            {formatINR(data?.earnings.eligiblePayout ?? 0)}
          </span>
        </div>
        <div className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">Pending settlement</span>
          <span className="font-mono text-headline-md text-light-on-surface tabular-nums">
            {formatINR(data?.earnings.pendingSettlement ?? 0)}
          </span>
        </div>
        <div className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">Completed rentals</span>
          <span className="font-mono text-headline-md text-light-tertiary tabular-nums">
            {data?.earnings.completedRentals ?? 0}
          </span>
        </div>
      </section>

      {loading ? (
        <div className="h-48 rounded-lg bg-light-surface-container animate-pulse" />
      ) : (
        <>
          {/* Incoming Rental Requests */}
          <section className="flex flex-col gap-4">
            <h2 className="font-headline text-headline-md text-light-on-surface">Incoming rental requests</h2>
            {!data || data.incomingRequests.length === 0 ? (
              <div className="rounded-lg bg-light-surface-container-lowest p-6 text-body-md text-light-on-surface-variant shadow-[0_2px_12px_rgba(28,27,29,0.05)]">
                No incoming requests yet. Published listings are discoverable to neighbours nearby.
              </div>
            ) : (
              data.incomingRequests.map((reqItem) => (
                <article
                  key={reqItem.id}
                  className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 font-label text-label-sm">
                      <span
                        className={
                          reqItem.status === 'requested'
                            ? 'text-light-secondary'
                            : reqItem.status === 'declined'
                              ? 'text-light-on-surface-variant'
                              : 'text-light-tertiary'
                        }
                      >
                        {reqItem.status === 'requested'
                          ? 'Pending decision'
                          : reqItem.status === 'payment_pending'
                            ? 'Accepted · Awaiting payment'
                            : reqItem.status === 'confirmed'
                              ? 'Paid · Ready for handover'
                              : reqItem.status === 'returned'
                                ? 'Borrower recorded return · Confirm receipt'
                                : reqItem.status}
                      </span>
                      <span aria-hidden="true" className="text-light-outline">·</span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant">{reqItem.code}</span>
                    </div>
                    <h3 className="font-title text-title-lg text-light-on-surface">
                      {reqItem.listingTitle} · {reqItem.startDate} – {reqItem.endDate} ({reqItem.days} days)
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      Requested by {reqItem.borrowerSummary?.displayName || 'Neighbour'} ·{' '}
                      {reqItem.borrowerSummary?.verified ? 'Verified neighbour' : 'Member'} (
                      {reqItem.borrowerSummary?.rating.toFixed(1) || '5.0'} rating) · {formatINR(reqItem.subtotal)} payout
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {reqItem.status === 'requested' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleDecision(reqItem.id, 'accept')}
                          className="rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary hover:bg-light-primary-container transition-colors cursor-pointer"
                        >
                          Accept request
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDecision(reqItem.id, 'decline')}
                          className="rounded-full bg-light-surface-container px-4 py-2.5 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-high transition-colors cursor-pointer"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {reqItem.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => void handleLenderAck(reqItem.id, 'pickup')}
                        className="rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary cursor-pointer"
                      >
                        Acknowledge pickup
                      </button>
                    )}
                    {['picked_up', 'due', 'overdue', 'returned'].includes(reqItem.status) && !reqItem.returnLenderAckAt && (
                      <button
                        type="button"
                        onClick={() => void handleLenderAck(reqItem.id, 'return')}
                        className="rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary cursor-pointer"
                      >
                        Confirm return
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </section>

          {/* Published Listings */}
          <section className="flex flex-col gap-4">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Your listings ({data?.listings.length ?? 0})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data?.listings.map((lst) => (
                <article
                  key={lst.id}
                  className="rounded-lg bg-light-surface-container-lowest p-4 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <SafeImage
                      src={lst.imageUrl}
                      alt={lst.title}
                      className="w-20 h-16 rounded-md object-cover bg-light-surface-container-low shrink-0"
                    />
                    <div className="flex flex-col gap-0.5">
                      <span
                        className={`font-label text-label-sm ${
                          lst.status === 'published'
                            ? 'text-light-tertiary'
                            : lst.status === 'review'
                              ? 'text-light-secondary'
                              : 'text-light-on-surface-variant'
                        }`}
                      >
                        {lst.status === 'published'
                          ? 'Active'
                          : lst.status === 'review'
                            ? 'In moderation review'
                            : lst.status === 'rejected'
                              ? 'Needs edits / Rejected'
                              : 'Paused'}
                      </span>
                      <h3 className="font-title text-title-md text-light-on-surface">{lst.title}</h3>
                      <p className="font-mono text-mono-sm text-light-primary tabular-nums">
                        {formatINRWhole(lst.pricePerDay)}/day · {lst.locality}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => openEditModal(lst)}
                      className="inline-flex items-center gap-1 rounded-full bg-light-surface-container-low px-3.5 py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-variant transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">
                        edit_location_alt
                      </span>
                      <span>Location &amp; status</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBlockDatesListing(lst)}
                      className="rounded-full bg-light-surface-container-low px-3.5 py-2 font-label text-label-md text-light-primary hover:bg-light-surface-variant transition-colors cursor-pointer"
                    >
                      Availability
                    </button>
                    {(lst.status === 'published' || lst.status === 'paused') && (
                      <button
                        type="button"
                        onClick={() => void handleToggleListingStatus(lst)}
                        className="rounded-full bg-light-surface-container px-4 py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-high transition-colors cursor-pointer"
                      >
                        {lst.status === 'paused' ? 'Reactivate' : 'Pause'}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </>
      )}

      {/* Block-out Dates Availability Modal */}
      {blockDatesListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-light-surface-container-lowest p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                Block-out dates · {blockDatesListing.title}
              </h3>
              <button
                type="button"
                onClick={() => setBlockDatesListing(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <form onSubmit={(e) => void handleAddBlockedDate(e)} className="flex gap-2">
              <input
                type="date"
                required
                value={newBlockedDate}
                onChange={(e) => setNewBlockedDate(e.target.value)}
                className="flex-1 rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 font-mono text-mono-md"
              />
              <button
                type="submit"
                className="rounded-full bg-light-primary px-4 py-2 font-label text-label-md text-light-on-primary cursor-pointer"
              >
                Block date
              </button>
            </form>
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant">Blocked dates:</span>
              {blockDatesListing.blockedDates.length === 0 ? (
                <p className="font-body text-body-sm text-light-outline">No blocked dates configured.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {blockDatesListing.blockedDates.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => void handleRemoveBlockedDate(d)}
                      className="inline-flex items-center gap-1 rounded-md bg-light-surface-container px-2.5 py-1 font-mono text-mono-sm text-light-on-surface hover:bg-light-error-container cursor-pointer"
                    >
                      <span>{d}</span>
                      <span className="material-symbols-outlined text-[14px]">close</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Edit Location & Status Modal */}
      {editListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/50 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) => void handleSaveListingEdits(e)}
            className="w-full max-w-lg rounded-xl bg-light-surface-container-lowest p-6 shadow-xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                Edit location &amp; status
              </h3>
              <button
                type="button"
                onClick={() => setEditListing(null)}
                aria-label="Close editor"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {editError && (
              <div className="rounded-lg bg-light-error-container p-3 font-body text-body-sm text-light-on-error-container">
                {editError}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-lst-title" className="font-label text-label-md text-light-on-surface">
                Listing title
              </label>
              <input
                id="edit-lst-title"
                type="text"
                required
                minLength={3}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="edit-lst-locality" className="font-label text-label-md text-light-on-surface">
                  Neighbourhood / Location
                </label>
                <input
                  id="edit-lst-locality"
                  type="text"
                  required
                  minLength={2}
                  value={editLocality}
                  onChange={(e) => setEditLocality(e.target.value)}
                  placeholder="e.g. Indiranagar"
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
                />
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {['Indiranagar', 'Koramangala', 'HSR Layout', 'Jayanagar', 'Whitefield'].map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setEditLocality(loc)}
                      className={`rounded-full px-2 py-0.5 font-label text-label-sm cursor-pointer ${
                        editLocality.toLowerCase() === loc.toLowerCase()
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high'
                      }`}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="edit-lst-price" className="font-label text-label-md text-light-on-surface">
                  Daily rate (₹)
                </label>
                <input
                  id="edit-lst-price"
                  type="number"
                  required
                  min={50}
                  step={10}
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2 font-mono text-mono-md focus:border-light-primary focus:ring-light-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-lst-address" className="font-label text-label-md text-light-on-surface">
                Exact pickup address (shared only after booking payment)
              </label>
              <input
                id="edit-lst-address"
                type="text"
                required
                minLength={4}
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                placeholder="100 Feet Road, Near Metro Gate"
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="edit-lst-status" className="font-label text-label-md text-light-on-surface">
                  Listing status
                </label>
                {editListing.status === 'review' || editListing.status === 'rejected' ? (
                  <div className="rounded-lg bg-light-surface-container px-3.5 py-2 font-label text-label-md text-light-secondary">
                    {editListing.status === 'review' ? 'In moderation review' : 'Needs edits / Rejected'}
                  </div>
                ) : (
                  <select
                    id="edit-lst-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as 'published' | 'paused')}
                    className="rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2 font-label text-label-md focus:border-light-primary focus:ring-light-primary"
                  >
                    <option value="published">Active (Discoverable)</option>
                    <option value="paused">Paused (Hidden from search)</option>
                  </select>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="edit-lst-avail" className="font-label text-label-md text-light-on-surface">
                  Availability status label
                </label>
                <input
                  id="edit-lst-avail"
                  type="text"
                  required
                  minLength={2}
                  value={editAvailabilityLabel}
                  onChange={(e) => setEditAvailabilityLabel(e.target.value)}
                  placeholder="Available today"
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
                />
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {['Available today', 'Available this weekend', 'By appointment', 'Paused by owner'].map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setEditAvailabilityLabel(lbl)}
                      className={`rounded-full px-2 py-0.5 font-label text-label-sm cursor-pointer ${
                        editAvailabilityLabel === lbl
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-light-outline-variant/30">
              <button
                type="button"
                onClick={() => setEditListing(null)}
                className="rounded-full bg-light-surface-container px-4 py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-high cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="rounded-full bg-light-primary px-5 py-2 font-label text-label-md text-light-on-primary hover:bg-light-primary-container cursor-pointer disabled:opacity-60"
              >
                {editSaving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
