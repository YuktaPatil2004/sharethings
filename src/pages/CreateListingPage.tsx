import React, { useEffect, useState } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/AppShell';
import type { CategoryItem, ListingItem } from '../types';

const SAMPLE_PHOTOS = [
  {
    label: 'Cordless Drill / Power Tool',
    url: 'https://lh3.googleusercontent.com/aida/ALJJyrAa54FIN_cdceQ26XwZsIv26g6hfd4c9VfGLq6u_XEGqsPAKubU11lRkof1iH0U463vxXpLaBhzaumtgjnV5IrEfQeXCfPNEODITsXCT4uQCV51HtMAiWwLFrXT_Yqh_E_sgfJq2u_LEiqvVh707_57Vfsmg8tXD7a1chvm06ridCGbUbM2y_Cko1gUyNw0apK0qINnpghNE78POGE_b6VXcD2GK-VwGc0V8qGhhClGPJAeVWO26SFswuhvRA',
  },
  {
    label: 'Mirrorless Camera / AV',
    url: 'https://lh3.googleusercontent.com/aida/ALJJyrB2BobPhL-u8Qy_c9T7HaEVo9-7r-pf1xEbV2V9nS79muZcbJ9Ppv1iHAktVf_FoqCt6nhb7eg4VdUPrJPeKbW3M2W7nH-PX4wJ0eR5pnIqNU9aIKP5bu6dmsSszv_W8rVi2Aw2C9Sl35t9ob-eSuAm6jrinyDV6Dx65J5ePER8J050t5vBiRx5aRUMFIQnlT_52l24nzVi0WK4EMAd4A5RI7PnHSf7jL2iyDZE49is0wz9Lfue01I4iSvMMC6oMNE',
  },
  {
    label: 'Camping Tent / Outdoors',
    url: 'https://lh3.googleusercontent.com/aida/ALJJyrAYUuRqyK63ujUfnNs7yxDaK6BebF89LkKaDH5kqaqAUkVZPAiS4hyVmkHS3eo0Qvdgaun5c5tlsOv9QOejzehyZxtttVN22Xf9BQS0dEI03Tv6l5YwWycgKxS8S6WAhCBy6-kT0vyAl64W61zrLNsw0sag4C8delUbLAoQguNoNq09ZydjYre6gimwlVfQKd8bjDD5cJRgNt6obR496MWmZiZTJKKDmVApBK7xB11la7ev7JwDLCQhm54',
  },
  {
    label: 'Home Projector',
    url: 'https://lh3.googleusercontent.com/aida/ALJJyrAu1BvU6Mf7tx8E3DpqlROzzFYd5SdYS_PvE89uDL4hxQxhtFUCFQl7CdS9GYC79uzHlSLKZyuAmZYGqKlmDSqbJ16cmdeSWDEdvK7DXCX7S9qX0Fp5dbHouYyA2_LF7914Pw12wSSnMrA7NYUNDkz1fK751xqg92eUB3NBJw_smOhlYvIoXHwuHoFOjqtXHHcEspfGdmvfDMasMwzf-mnFKEsGVLVO02T6Ud4jrbxPET_81p_tXFuZ',
  },
  {
    label: 'Folding Tables / Events',
    url: 'https://lh3.googleusercontent.com/aida/ALJJyrDcYUWJHOd84IbCJIJeT_UgSWfhJtUPLhySQI21iqU1dCFayZHEYSNI9h7fR8_d-oSqS_wTG3kqKYCVlPyVZkZzJgpW6XhKPKPHuNFctj7Df2lhgeATlgd7geSxdkmnuezl0wLJ9bRxjG0eQgxKZjf_055Z_h8sePn0hxxeXhqcfYi_TLqJWI-PLzfFsw_GRTzIr5dg2ruaWdUdZdnvz7Mw6H4EZ1UnDmjj98COUL0HFMft2qv2my1uxGgpXAI',
  },
  {
    label: 'Pressure Washer / Home',
    url: 'https://lh3.googleusercontent.com/aida/ALJJyrCFdgiWOKGIJ7fgzC-8NkSOmifn4ynl2nLGQA3oJxVwtFe9PN0arVe9ADjHh9wIk-g58GcdrdwQFNbhjdxCo87U0Al4EipRE6jx1YTk0TlfIo8MBs7suBmeh3gX6TjjJDgWKut3pK5FPILgZhrU0vBzEoh_E_Ra1rBCOHVUDd9BQzjvHFxWXxO-lCI7M6aJEKexqc4jdgUnDTH92Bnc0goU6rdstIYiF-hEaRDepwstgJQ9_Jrdh4a6j_2ljiOJ',
  },
];

export function CreateListingPage() {
  const { user, navigate, signInAsPilotMember } = useAuth();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [title, setTitle] = useState('');
  const [categorySlug, setCategorySlug] = useState('tools');
  const [condition, setCondition] = useState<'Like New' | 'Good' | 'Well-Used'>('Like New');
  const [pricePerDay, setPricePerDay] = useState('500');
  const [securityDeposit, setSecurityDeposit] = useState('0');
  const [locality, setLocality] = useState(user?.locality || 'Indiranagar');
  const [exactPickupAddress, setExactPickupAddress] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState(SAMPLE_PHOTOS[0].url);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedListing, setSubmittedListing] = useState<ListingItem | null>(null);

  useEffect(() => {
    apiRequest<{ categories: CategoryItem[] }>('/api/categories')
      .then((res) => {
        setCategories(res.categories);
        if (res.categories.length > 0) setCategorySlug(res.categories[0].slug);
      })
      .catch(() => {});
  }, []);

  if (!user) {
    return (
      <AppShell variant="contextual" backLabel="Back to My listings" backPath="/my-listings" contextRightLabel="New listing draft">
        <main className="flex-1 max-w-xl w-full mx-auto px-4 py-12 text-center flex flex-col items-center gap-4">
          <h1 className="font-headline text-headline-md text-light-on-surface">Sign in to list an item</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Verified community members can publish items, control pricing, and manage pickup handovers.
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
              className="rounded-full bg-light-surface-container-low px-5 py-2.5 font-label text-label-md text-light-primary cursor-pointer"
            >
              Continue as Meera Nair (Pilot Member)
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
      const res = await apiRequest<{ listing: ListingItem }>('/api/listings', {
        method: 'POST',
        body: {
          title,
          categorySlug,
          condition,
          pricePerDay: Number(pricePerDay),
          securityDeposit: Number(securityDeposit || 0),
          locality,
          exactPickupAddress,
          description,
          imageUrl,
        },
      });
      setSubmittedListing(res.listing);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit listing.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell variant="contextual" backLabel="Back to My listings" backPath="/my-listings" contextRightLabel="New listing draft">
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">List an item for rent</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            New listings enter a quick moderation check before becoming visible to nearby borrowers.
          </p>
        </div>

        {!submittedListing ? (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="rounded-xl bg-light-surface-container-lowest p-6 sm:p-8 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col gap-5"
          >
            {error && (
              <div className="rounded-lg bg-light-error-container p-3.5 text-body-sm text-light-on-error-container">{error}</div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="item-title" className="font-label text-label-lg text-light-on-surface">
                Item title
              </label>
              <input
                id="item-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Bosch Random Orbit Sander"
                className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="item-category" className="font-label text-label-lg text-light-on-surface">
                  Category
                </label>
                <select
                  id="item-category"
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="item-condition" className="font-label text-label-lg text-light-on-surface">
                  Condition
                </label>
                <select
                  id="item-condition"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as 'Like New' | 'Good' | 'Well-Used')}
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                >
                  <option value="Like New">Like New</option>
                  <option value="Good">Good</option>
                  <option value="Well-Used">Well-Used</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="item-price" className="font-label text-label-lg text-light-on-surface">
                  Daily rate (₹)
                </label>
                <input
                  id="item-price"
                  type="number"
                  min={50}
                  required
                  value={pricePerDay}
                  onChange={(e) => setPricePerDay(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="item-deposit" className="font-label text-label-lg text-light-on-surface">
                  Deposit (₹)
                </label>
                <input
                  id="item-deposit"
                  type="number"
                  min={0}
                  value={securityDeposit}
                  onChange={(e) => setSecurityDeposit(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="item-locality" className="font-label text-label-lg text-light-on-surface">
                  Neighbourhood
                </label>
                <input
                  id="item-locality"
                  type="text"
                  required
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="item-address" className="font-label text-label-lg text-light-on-surface">
                Exact pickup address (hidden until payment is confirmed)
              </label>
              <input
                id="item-address"
                type="text"
                value={exactPickupAddress}
                onChange={(e) => setExactPickupAddress(e.target.value)}
                placeholder="e.g. 12th Main, HAL 2nd Stage, Indiranagar, Bengaluru 560038"
                className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="item-photo" className="font-label text-label-lg text-light-on-surface">
                Item photo preset
              </label>
              <select
                id="item-photo"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              >
                {SAMPLE_PHOTOS.map((p) => (
                  <option key={p.label} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="item-desc" className="font-label text-label-lg text-light-on-surface">
                Description &amp; included accessories
              </label>
              <textarea
                id="item-desc"
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what is included, pickup expectations, and any care notes..."
                className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-light-outline-variant/40">
              <button
                type="button"
                onClick={() => navigate('/my-listings')}
                className="rounded-full bg-light-surface-container px-5 py-2.5 font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-high transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-light-primary px-6 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm hover:bg-light-primary-container transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit for moderation'}
              </button>
            </div>
          </form>
        ) : (
          <div className="rounded-xl bg-light-tertiary-container/15 p-6 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-light-tertiary">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                check_circle
              </span>
              <h2 className="font-headline text-headline-sm">
                Listing submitted for moderation · {submittedListing.code}
              </h2>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Your item is in the review queue. Once approved, nearby borrowers can discover and request dates.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/my-listings')}
                className="rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary cursor-pointer"
              >
                Go to My listings
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="rounded-full bg-light-surface-container-lowest px-4 py-2.5 font-label text-label-md text-light-primary cursor-pointer"
              >
                Preview in Admin Queue
              </button>
            </div>
          </div>
        )}
      </main>
    </AppShell>
  );
}
