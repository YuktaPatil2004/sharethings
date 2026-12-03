import React, { useEffect, useState } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/AppShell';
import type { RentalItem, SupportCaseItem } from '../types';

export function SupportCasePage() {
  const { user, navigate, signInAsPilotMember, refreshNotificationsCount } = useAuth();
  const [rentals, setRentals] = useState<RentalItem[]>([]);
  const [selectedRentalId, setSelectedRentalId] = useState('');
  const [category, setCategory] = useState('Condition discrepancy at pickup');
  const [description, setDescription] = useState('');
  const [evidenceSummary, setEvidenceSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdCase, setCreatedCase] = useState<SupportCaseItem | null>(null);

  const urlParams = new URLSearchParams(window.location.search);
  const queryRentalId = urlParams.get('rentalId') || '';
  const queryListingId = urlParams.get('listingId') || '';

  useEffect(() => {
    if (!user) return;
    apiRequest<{ rentals: RentalItem[] }>('/api/rentals')
      .then((res) => {
        setRentals(res.rentals);
        if (queryRentalId) {
          setSelectedRentalId(queryRentalId);
        } else if (res.rentals.length > 0) {
          setSelectedRentalId(res.rentals[0].id);
        }
      })
      .catch(() => {});
  }, [user, queryRentalId]);

  if (!user) {
    return (
      <AppShell variant="contextual" backLabel="Back to My rentals" backPath="/my-rentals" contextRightLabel="Trust & Safety">
        <main className="flex-1 max-w-xl w-full mx-auto px-4 py-12 text-center flex flex-col items-center gap-4">
          <h1 className="font-headline text-headline-md text-light-on-surface">Sign in to open a support case</h1>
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
              Continue as Meera Nair
            </button>
          </div>
        </main>
      </AppShell>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ supportCase: SupportCaseItem }>('/api/cases', {
        method: 'POST',
        body: {
          rentalId: selectedRentalId || undefined,
          listingId: queryListingId || undefined,
          category,
          description,
          evidenceSummary: evidenceSummary || 'Submitted via Trust & Safety intake form',
        },
      });
      setCreatedCase(res.supportCase);
      void refreshNotificationsCount();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit support case.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell variant="contextual" backLabel="Back to My rentals" backPath="/my-rentals" contextRightLabel="Trust & Safety">
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">
            Report an issue or dispute
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Every case is linked to your transaction timeline and reviewed by an Operations specialist.
          </p>
        </div>

        {!createdCase ? (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="rounded-xl bg-light-surface-container-lowest p-6 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col gap-5"
          >
            {error && (
              <div className="rounded-lg bg-light-error-container p-3 text-body-sm text-light-on-error-container">{error}</div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="case-rental" className="font-label text-label-md text-light-on-surface">
                Related rental or listing
              </label>
              <select
                id="case-rental"
                value={selectedRentalId}
                onChange={(e) => setSelectedRentalId(e.target.value)}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
              >
                {rentals.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.listingTitle} ({r.lenderSummary?.displayName || 'Neighbour'})
                  </option>
                ))}
                <option value="">General listing / account concern</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="case-category" className="font-label text-label-md text-light-on-surface">
                Issue category
              </label>
              <select
                id="case-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
              >
                <option value="Condition discrepancy at pickup">Condition discrepancy at pickup</option>
                <option value="Late return / no-show">Late return / no-show</option>
                <option value="Damage or missing accessory">Damage or missing accessory</option>
                <option value="Prohibited or misleading listing">Prohibited or misleading listing</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="case-evidence" className="font-label text-label-md text-light-on-surface">
                Evidence note (optional)
              </label>
              <input
                id="case-evidence"
                type="text"
                value={evidenceSummary}
                onChange={(e) => setEvidenceSummary(e.target.value)}
                placeholder="e.g. Timestamped handover photo showing missing charger"
                className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="case-desc" className="font-label text-label-md text-light-on-surface">
                What happened?
              </label>
              <textarea
                id="case-desc"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the issue and any steps already taken with the counterparty..."
                className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/my-rentals')}
                className="rounded-full bg-light-surface-container px-5 py-2.5 font-label text-label-lg text-light-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-light-primary px-6 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm hover:bg-light-primary-container transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit case'}
              </button>
            </div>
          </form>
        ) : (
          <section className="rounded-xl bg-light-tertiary-container/15 p-6 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-light-tertiary">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                check_circle
              </span>
              <h2 className="font-headline text-headline-sm">Case opened · {createdCase.code}</h2>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Your report and transaction timeline have been routed to Operations. You can track status in My rentals.
            </p>
            <button
              type="button"
              onClick={() => navigate('/my-rentals')}
              className="self-start rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary cursor-pointer"
            >
              Return to My rentals
            </button>
          </section>
        )}
      </main>
    </AppShell>
  );
}
