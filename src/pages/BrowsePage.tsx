import React, { useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { SafeImage } from '../components/SafeImage';
import { formatINRWhole } from '../lib/format';
import type { CategoryItem, ListingItem, UserProfile } from '../types';

const INDIAN_LOCALITIES = [
  'Indiranagar',
  'Koramangala',
  'HSR Layout',
  'Jayanagar',
  'Malleswaram',
  'Whitefield',
];

export function BrowsePage() {
  const { user, activeCity, setActiveCity, activeLocality, setActiveLocality, updateUserLocal, navigate } = useAuth();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [maxDistance, setMaxDistance] = useState<string>('8');
  const [maxPrice, setMaxPrice] = useState<number>(1500);
  const [conditions, setConditions] = useState<string[]>(['Like New', 'Good', 'Well-Used']);
  const [sortBy, setSortBy] = useState<string>('relevance');
  const [dateWindow, setDateWindow] = useState<'any' | 'today' | 'weekend'>('any');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [editingLocation, setEditingLocation] = useState(false);
  const [draftCity, setDraftCity] = useState(activeCity);
  const [draftLocality, setDraftLocality] = useState(activeLocality === 'all' ? '' : activeLocality);
  const [locationSavedMsg, setLocationSavedMsg] = useState<string | null>(null);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (activeCategory !== 'all') params.set('category', activeCategory);
      if (activeLocality !== 'all' && activeLocality.trim()) params.set('locality', activeLocality.trim());
      params.set('maxPrice', String(maxPrice));
      params.set('maxDistance', maxDistance);
      if (conditions.length > 0) params.set('conditions', conditions.join(','));
      params.set('sort', sortBy);

      if (dateWindow === 'today') {
        const today = new Date().toISOString().slice(0, 10);
        params.set('startDate', today);
        params.set('endDate', today);
      } else if (dateWindow === 'weekend') {
        params.set('startDate', '2026-12-05');
        params.set('endDate', '2026-12-06');
      }

      const [catRes, listRes] = await Promise.all([
        categories.length === 0 ? apiRequest<{ categories: CategoryItem[] }>('/api/categories') : Promise.resolve(null),
        apiRequest<{ listings: ListingItem[]; city?: string }>(`/api/listings?${params.toString()}`),
      ]);

      if (catRes) setCategories(catRes.categories);
      if (listRes.city) setActiveCity(listRes.city);
      setListings(listRes.listings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load local listings.');
    } finally {
      setLoading(false);
    }
  }, [query, activeCategory, activeLocality, maxPrice, maxDistance, conditions, sortBy, dateWindow, categories.length, setActiveCity]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchListings();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchListings]);

  const toggleCondition = (cond: string) => {
    setConditions((prev) =>
      prev.includes(cond) ? prev.filter((c) => c !== cond) : [...prev, cond]
    );
  };

  const resetAllFilters = () => {
    setQuery('');
    setActiveCategory('all');
    setActiveLocality('all');
    setDraftLocality('');
    setMaxDistance('8');
    setMaxPrice(1500);
    setConditions(['Like New', 'Good', 'Well-Used']);
    setSortBy('relevance');
    setDateWindow('any');
  };

  const cycleDateWindow = () => {
    setDateWindow((prev) => (prev === 'any' ? 'today' : prev === 'today' ? 'weekend' : 'any'));
  };

  const cycleDistance = () => {
    setMaxDistance((prev) => (prev === '8' ? '4' : prev === '4' ? '2' : '8'));
  };

  const dateLabel =
    dateWindow === 'any' ? 'Any dates' : dateWindow === 'today' ? 'Available today' : 'This weekend';

  return (
    <main id="browse" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
      {/* Compact Discovery Header */}
      <section aria-label="Search nearby rentals" className="rounded-xl bg-light-surface-container-low p-5 sm:p-7 flex flex-col gap-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex flex-col gap-1.5 max-w-2xl">
            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
              Borrow useful things from neighbours nearby
            </h1>
            <p className="font-body text-body-md sm:text-body-lg text-light-on-surface-variant text-pretty">
              Verified local listings with clear daily rates, condition notes, and tracked pickup and return.
            </p>
          </div>
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setDraftCity(activeCity);
                setDraftLocality(activeLocality === 'all' ? '' : activeLocality);
                setLocationSavedMsg(null);
                setEditingLocation((v) => !v);
              }}
              aria-expanded={editingLocation}
              className="inline-flex items-center gap-2 rounded-full bg-light-surface-container-lowest px-4 py-2 text-light-on-surface shadow-sm hover:bg-light-surface-container transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-light-secondary" aria-hidden="true">
                location_on
              </span>
              <span className="font-label text-label-md">
                {activeLocality !== 'all' ? `${activeLocality}, ` : ''}
                {activeCity} · <span className="tabular-nums">{listings.length}</span> active
              </span>
              <span className="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">
                edit
              </span>
            </button>

            {editingLocation && (
              <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl bg-light-surface-container-lowest p-4 shadow-xl z-40 border border-light-outline-variant/40 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="font-title text-title-sm text-light-on-surface">Change location</span>
                  <button
                    type="button"
                    onClick={() => setEditingLocation(false)}
                    aria-label="Close location editor"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-light-surface-container cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">close</span>
                  </button>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="browse-city-input" className="font-label text-label-sm text-light-on-surface-variant">
                    City / Region
                  </label>
                  <input
                    id="browse-city-input"
                    type="text"
                    value={draftCity}
                    onChange={(e) => setDraftCity(e.target.value)}
                    placeholder="e.g. Bengaluru Pilot Area"
                    className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm focus:border-light-primary focus:ring-light-primary"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="browse-loc-input" className="font-label text-label-sm text-light-on-surface-variant">
                    Neighbourhood / Locality
                  </label>
                  <input
                    id="browse-loc-input"
                    type="text"
                    value={draftLocality}
                    onChange={(e) => setDraftLocality(e.target.value)}
                    placeholder="All areas (or type Indiranagar...)"
                    className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm focus:border-light-primary focus:ring-light-primary"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setDraftLocality('')}
                      className={`rounded-full px-2.5 py-1 font-label text-label-sm cursor-pointer ${
                        !draftLocality ? 'bg-light-primary text-light-on-primary' : 'bg-light-surface-container text-light-on-surface-variant'
                      }`}
                    >
                      All areas
                    </button>
                    {INDIAN_LOCALITIES.map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setDraftLocality(loc)}
                        className={`rounded-full px-2.5 py-1 font-label text-label-sm cursor-pointer ${
                          draftLocality.toLowerCase() === loc.toLowerCase()
                            ? 'bg-light-primary text-light-on-primary'
                            : 'bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high'
                        }`}
                      >
                        {loc}
                      </button>
                    ))}
                  </div>
                </div>

                {locationSavedMsg && <p className="font-label text-label-sm text-light-tertiary">{locationSavedMsg}</p>}

                <div className="flex items-center justify-between gap-2 pt-1">
                  {user && draftLocality.trim() ? (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await apiRequest<{ user: UserProfile }>('/api/users/me', {
                            method: 'PATCH',
                            body: { locality: draftLocality.trim() },
                          });
                          updateUserLocal(res.user);
                          setLocationSavedMsg('Saved to your profile');
                        } catch {
                          setLocationSavedMsg('Could not save profile');
                        }
                      }}
                      className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                    >
                      Save as my locality
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (draftCity.trim()) setActiveCity(draftCity.trim());
                      setActiveLocality(draftLocality.trim() || 'all');
                      setEditingLocation(false);
                    }}
                    className="rounded-full bg-light-primary px-4 py-1.5 font-label text-label-md text-light-on-primary cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Unified Search Bar + Quick Locality/Date Controls */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              void fetchListings();
            }}
            className="flex items-center flex-1 rounded-full bg-light-surface-container-lowest p-1.5 pl-5 shadow-[0_2px_12px_rgba(28,27,29,0.06)] focus-within:ring-2 focus-within:ring-light-primary"
          >
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search nearby items"
              placeholder="Search drills, projectors, tents, or neighbourhood..."
              className="w-full border-0 bg-transparent p-0 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-0"
            />
            <button
              type="submit"
              aria-label="Search items"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-primary text-light-on-primary transition-colors hover:bg-light-primary-container cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                search
              </span>
            </button>
          </form>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-full bg-light-surface-container-lowest px-4 py-2.5 font-label text-label-md text-light-on-surface shadow-sm shrink-0 whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                tune
              </span>
              <span>Filters</span>
            </button>

            <button
              type="button"
              onClick={cycleDateWindow}
              className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container-lowest px-4 py-2.5 font-label text-label-md text-light-on-surface shadow-sm hover:bg-light-surface-container transition-colors shrink-0 whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
                calendar_today
              </span>
              <span>{dateLabel}</span>
            </button>

            <button
              type="button"
              onClick={cycleDistance}
              className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container-lowest px-4 py-2.5 font-label text-label-md text-light-on-surface shadow-sm hover:bg-light-surface-container transition-colors shrink-0 whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-light-secondary" aria-hidden="true">
                near_me
              </span>
              <span>Within {maxDistance} km</span>
            </button>
          </div>
        </div>
      </section>

      {/* Category Filter Rail */}
      <section aria-label="Item categories" className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          aria-pressed={activeCategory === 'all'}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-label text-label-md shadow-sm transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
            activeCategory === 'all'
              ? 'bg-light-primary text-light-on-primary'
              : 'bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container'
          }`}
        >
          <span>All items</span>
        </button>

        {categories.map((cat) => {
          const active = activeCategory === cat.slug;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.slug)}
              aria-pressed={active}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-label text-label-md shadow-sm transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container'
              }`}
            >
              <span
                className={`material-symbols-outlined text-[18px] ${
                  active ? 'text-light-on-primary' : 'text-light-secondary'
                }`}
                aria-hidden="true"
              >
                {cat.icon}
              </span>
              <span>{cat.label}</span>
            </button>
          );
        })}
      </section>

      {/* Split Discovery + Filters */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
        <aside
          aria-label="Filter listings"
          className={`${
            mobileFiltersOpen ? 'flex' : 'hidden'
          } lg:flex flex-col gap-5 rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)]`}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Filters</h2>
            <button
              type="button"
              onClick={resetAllFilters}
              className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
            >
              Reset
            </button>
          </div>

          <div className="flex flex-col gap-2.5 pt-2 border-t border-light-outline-variant/40">
            <span className="font-label text-label-lg text-light-on-surface">Distance</span>
            {[
              { value: '8', label: 'Within 8 km' },
              { value: '4', label: 'Within 4 km' },
              { value: '2', label: 'Walking / short auto (~2 km)' },
            ].map((opt) => (
              <label key={opt.value} className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="distance"
                  value={opt.value}
                  checked={maxDistance === opt.value}
                  onChange={() => setMaxDistance(opt.value)}
                  className="text-light-primary focus:ring-light-primary border-light-outline"
                />
                <span className="font-body text-body-md text-light-on-surface-variant">{opt.label}</span>
              </label>
            ))}
          </div>

          <div className="flex flex-col gap-2.5 pt-3 border-t border-light-outline-variant/40">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-lg text-light-on-surface">Max daily rate</span>
              <span className="font-mono text-mono-sm text-light-primary tabular-nums">Up to {formatINRWhole(maxPrice)}</span>
            </div>
            <input
              type="range"
              min={200}
              max={1500}
              step={50}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-light-primary cursor-pointer"
            />
          </div>

          <div className="flex flex-col gap-2.5 pt-3 border-t border-light-outline-variant/40">
            <span className="font-label text-label-lg text-light-on-surface">Condition</span>
            {['Like New', 'Good', 'Well-Used'].map((cond) => (
              <label key={cond} className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={conditions.includes(cond)}
                  onChange={() => toggleCondition(cond)}
                  className="rounded text-light-primary focus:ring-light-primary border-light-outline"
                />
                <span className="font-body text-body-md text-light-on-surface-variant">{cond}</span>
              </label>
            ))}
          </div>

          <div className="rounded-md bg-light-surface-container-low p-3.5 flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[18px] text-light-primary shrink-0 mt-0.5" aria-hidden="true">
              shield
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Exact pickup addresses are hidden until a rental request is accepted and paid.
            </p>
          </div>
        </aside>

        {/* Main Listing Grid Column */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-body text-body-md text-light-on-surface-variant">
              Showing <span className="font-label text-light-on-surface tabular-nums">{listings.length}</span> approved{' '}
              {listings.length === 1 ? 'listing' : 'listings'} nearby
            </p>
            <div className="flex items-center gap-2">
              <label htmlFor="sort-select" className="font-label text-label-md text-light-on-surface-variant">
                Sort by
              </label>
              <select
                id="sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-full border-0 bg-light-surface-container-lowest py-1.5 pl-3.5 pr-8 font-label text-label-md text-light-on-surface shadow-sm focus:ring-2 focus:ring-light-primary"
              >
                <option value="relevance">Relevance</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="distance-asc">Nearest first</option>
                <option value="newest">Newest listings</option>
              </select>
            </div>
          </div>

          {error ? (
            <div className="rounded-lg bg-light-error-container/50 p-8 text-center flex flex-col items-center gap-3">
              <span className="material-symbols-outlined text-[36px] text-light-error" aria-hidden="true">
                error_outline
              </span>
              <h3 className="font-headline text-headline-sm text-light-on-surface">Unable to load listings</h3>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">{error}</p>
              <button
                type="button"
                onClick={() => void fetchListings()}
                className="rounded-full bg-light-primary px-5 py-2.5 text-light-on-primary font-label text-label-md cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4" aria-label="Loading listings">
              {[1, 2, 3, 4, 5, 6].map((idx) => (
                <div
                  key={idx}
                  className="rounded-lg bg-light-surface-container-lowest p-3 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col gap-3 animate-pulse"
                >
                  <div className="rounded-md bg-light-surface-container h-44 w-full" />
                  <div className="h-4 bg-light-surface-container rounded w-3/4" />
                  <div className="h-3 bg-light-surface-container rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : listings.length === 0 ? (
            <div className="rounded-lg bg-light-surface-container-lowest p-10 text-center shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col items-center gap-3">
              <span className="material-symbols-outlined text-[40px] text-light-outline" aria-hidden="true">
                search_off
              </span>
              <h3 className="font-headline text-headline-sm text-light-on-surface">No matching listings nearby</h3>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md mx-auto">
                Try widening your distance radius or clearing a category filter to see more neighbourhood items.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-2 inline-flex items-center justify-center rounded-full bg-light-primary px-5 py-2.5 text-light-on-primary font-label text-label-lg cursor-pointer"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
              {listings.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`/listings/${item.id}`)}
                  className="text-left h-full group rounded-lg bg-light-surface-container-lowest p-3 shadow-[0_2px_12px_rgba(28,27,29,0.05)] transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(28,27,29,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary flex flex-col gap-3 cursor-pointer"
                >
                  <div className="relative rounded-md overflow-hidden bg-light-surface-container-low aspect-[4/3] w-full">
                    <SafeImage src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex flex-col gap-2 px-1 flex-1 justify-between w-full">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5 font-label text-label-sm text-light-secondary">
                        <span>{item.categoryLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.condition}</span>
                      </div>
                      <h3 className="font-title text-title-md text-light-on-surface group-hover:text-light-primary transition-colors text-balance">
                        {item.title}
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {item.locality} · ~{item.distanceMiles.toFixed(1)} km
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant/30">
                      <span className="font-body text-body-sm text-light-tertiary">{item.availabilityLabel}</span>
                      <span className="font-mono text-mono-md text-light-primary tabular-nums shrink-0">
                        {formatINRWhole(item.pricePerDay)}/day
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
