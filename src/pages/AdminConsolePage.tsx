import React, { useEffect, useState, useCallback } from 'react';
import { apiRequest, apiUrl, getAdminToken } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatINRWhole } from '../lib/format';
import type { AuditEventItem, CategoryItem, ListingItem, PaymentRecordItem, SupportCaseItem } from '../types';

interface AdminOverview {
  kpis: {
    monthlyCompletedRentals: number;
    pendingListingReviews: number;
    openDisputes: number;
    totalCommission: number;
  };
  moderationQueue: ListingItem[];
  allListings: ListingItem[];
  cases: SupportCaseItem[];
  payments: PaymentRecordItem[];
  users: {
    id: string;
    displayName: string;
    locality: string;
    verified: boolean;
    status: 'active' | 'suspended' | 'deactivated';
    completedRentalsCount: number;
    rating: number;
  }[];
  categories: CategoryItem[];
  config: {
    city: string;
    currency: string;
    commissionRate: number;
    commissionRuleVersion: string;
  };
  auditLog: AuditEventItem[];
}

export function AdminConsolePage() {
  const { isAdminAuthed, setAdminSession, setActiveCity, navigate } = useAuth();
  const [bootstrapStatus, setBootstrapStatus] = useState<{ envConfigured: boolean; claimed: boolean } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<'moderation' | 'disputes' | 'payments' | 'users' | 'config' | 'audit'>(
    'moderation'
  );
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [commissionInput, setCommissionInput] = useState('10');
  const [cityInput, setCityInput] = useState('Bengaluru Pilot Area');

  useEffect(() => {
    apiRequest<{ envConfigured: boolean; claimed: boolean }>('/api/admin/bootstrap-status')
      .then(setBootstrapStatus)
      .catch(() => {});
  }, []);

  const loadOverview = useCallback(async () => {
    if (!isAdminAuthed) return;
    setLoading(true);
    try {
      const res = await apiRequest<AdminOverview>('/api/admin/overview', { useAdminToken: true });
      setOverview(res);
      setCommissionInput(String(Math.round(res.config.commissionRate * 100)));
      setCityInput(res.config.city || 'Bengaluru Pilot Area');
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to load console.');
    } finally {
      setLoading(false);
    }
  }, [isAdminAuthed]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await apiRequest<{ token: string }>('/api/admin/bootstrap', {
        method: 'POST',
        body: { passcode },
      });
      setAdminSession(res.token);
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not configure console.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await apiRequest<{ token: string }>('/api/admin/login', {
        method: 'POST',
        body: { passcode },
      });
      setAdminSession(res.token);
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid passcode.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleModerate = async (listingId: string, decision: 'approve' | 'reject') => {
    const reason = decision === 'approve' ? 'Policy check passed' : 'Incomplete item condition details';
    await apiRequest(`/api/admin/listings/${listingId}/moderate`, {
      method: 'POST',
      useAdminToken: true,
      body: { decision, reason },
    });
    setActionMsg(`Listing ${decision === 'approve' ? 'approved and published' : 'rejected'}.`);
    await loadOverview();
  };

  const handleResolveCase = async (caseId: string, refundAmount: number) => {
    await apiRequest(`/api/admin/cases/${caseId}/resolve`, {
      method: 'POST',
      useAdminToken: true,
      body: {
        resolutionNote: refundAmount > 0 ? `Partial refund ${formatINR(refundAmount)} approved` : 'Closed after review',
        refundAmount,
      },
    });
    setActionMsg('Support case resolved and audit event recorded.');
    await loadOverview();
  };

  const handleUserStatus = async (userId: string, nextStatus: 'active' | 'suspended') => {
    await apiRequest(`/api/admin/users/${userId}/status`, {
      method: 'POST',
      useAdminToken: true,
      body: {
        status: nextStatus,
        reason: nextStatus === 'suspended' ? 'Policy safety review' : 'Account reinstated after review',
      },
    });
    setActionMsg(`User account marked ${nextStatus}.`);
    await loadOverview();
  };

  const handleUpdateConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const rate = Number(commissionInput) / 100;
    try {
      const res = await apiRequest<{
        config: { city: string; currency: string; commissionRate: number; commissionRuleVersion: string };
      }>('/api/admin/config', {
        method: 'POST',
        useAdminToken: true,
        body: { city: cityInput.trim(), commissionRate: rate },
      });
      if (res.config?.city) {
        setActiveCity(res.config.city);
      }
      setActionMsg('Platform location & commission configuration updated.');
      await loadOverview();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to update platform configuration.');
    }
  };

  const handleToggleCategory = async (cat: CategoryItem) => {
    await apiRequest('/api/admin/config', {
      method: 'POST',
      useAdminToken: true,
      body: { categoryId: cat.id, categoryActive: !cat.active },
    });
    await loadOverview();
  };

  const handleExportCsv = async () => {
    const token = getAdminToken();
    const res = await fetch(apiUrl('/api/admin/ledger/export'), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const csv = await res.text();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sharethings-ledger.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isAdminAuthed) {
    const needsFirstRunSetup = bootstrapStatus && !bootstrapStatus.envConfigured && !bootstrapStatus.claimed;

    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface p-4">
        <div className="w-full max-w-md rounded-xl bg-light-surface-container-lowest p-6 sm:p-8 shadow-[0_6px_24px_rgba(28,27,29,0.08)] flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-light-primary text-light-on-primary">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  admin_panel_settings
                </span>
              </span>
              <h1 className="font-headline text-headline-sm text-light-on-surface">Operations Console</h1>
            </div>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
            >
              Marketplace
            </button>
          </div>

          <p className="font-body text-body-md text-light-on-surface-variant">
            {needsFirstRunSetup
              ? 'First-run setup: create an Operations passcode (min 8 characters) to claim the Admin & Moderation Console.'
              : 'Enter your Operations Console passcode to access moderation, disputes, financial ledger, and audit controls.'}
          </p>

          {authError && (
            <div className="rounded-lg bg-light-error-container p-3 font-body text-body-sm text-light-on-error-container">
              {authError}
            </div>
          )}

          <form onSubmit={(e) => void (needsFirstRunSetup ? handleBootstrap(e) : handleAdminLogin(e))} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-passcode" className="font-label text-label-md text-light-on-surface">
                {needsFirstRunSetup ? 'Set Operations passcode' : 'Operations passcode'}
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                minLength={needsFirstRunSetup ? 8 : 1}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="••••••••"
                className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
              />
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="w-full rounded-full bg-light-primary py-3 font-label text-label-lg text-light-on-primary hover:bg-light-primary-container transition-colors cursor-pointer"
            >
              {authBusy
                ? 'Verifying...'
                : needsFirstRunSetup
                  ? 'Claim Operations Console'
                  : 'Unlock Operations Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-light-surface text-light-on-surface">
      {/* Role-Protected Operations Sidebar */}
      <aside className="w-full md:w-64 bg-light-surface-container-lowest border-b md:border-b-0 md:border-r border-light-outline-variant/40 p-5 flex flex-col justify-between gap-6 shrink-0">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-light-primary text-light-on-primary">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                admin_panel_settings
              </span>
            </span>
            <span className="font-headline text-title-lg text-light-on-surface">Ops Console</span>
          </div>

          <nav aria-label="Admin sections" className="flex md:flex-col gap-1 overflow-x-auto">
            {[
              { id: 'moderation', icon: 'fact_check', label: 'Moderation queue' },
              { id: 'disputes', icon: 'gavel', label: 'Disputes & reports' },
              { id: 'payments', icon: 'payments', label: 'Commission & ledger' },
              { id: 'users', icon: 'group', label: 'Users & accounts' },
              { id: 'config', icon: 'tune', label: 'Categories & fees' },
              { id: 'audit', icon: 'history', label: 'Audit log' },
            ].map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id as typeof activeTab)}
                  className={`flex items-center gap-2.5 rounded-full px-4 py-2 font-label text-label-md shrink-0 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-light-surface-variant text-light-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 rounded-full bg-light-surface-container-low px-4 py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container transition-colors self-start whitespace-nowrap cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            storefront
          </span>
          <span>Back to Marketplace</span>
        </button>
      </aside>

      {/* Main Operations Workspace */}
      <main className="flex-1 p-6 sm:p-8 max-w-5xl flex flex-col gap-6">
        {/* KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-lg bg-light-surface-container-lowest p-4 shadow-[0_2px_12px_rgba(28,27,29,0.05)]">
            <span className="font-label text-label-md text-light-on-surface-variant">Monthly completed rentals</span>
            <p className="font-mono text-headline-md text-light-primary tabular-nums mt-1">
              {overview?.kpis.monthlyCompletedRentals ?? '—'}
            </p>
          </div>
          <div className="rounded-lg bg-light-surface-container-lowest p-4 shadow-[0_2px_12px_rgba(28,27,29,0.05)]">
            <span className="font-label text-label-md text-light-on-surface-variant">Pending listing reviews</span>
            <p className="font-mono text-headline-md text-light-secondary tabular-nums mt-1">
              {overview?.kpis.pendingListingReviews ?? '—'}
            </p>
          </div>
          <div className="rounded-lg bg-light-surface-container-lowest p-4 shadow-[0_2px_12px_rgba(28,27,29,0.05)]">
            <span className="font-label text-label-md text-light-on-surface-variant">Open disputes</span>
            <p className="font-mono text-headline-md text-light-error tabular-nums mt-1">
              {overview?.kpis.openDisputes ?? '—'}
            </p>
          </div>
        </section>

        {actionMsg && (
          <div className="rounded-lg bg-light-tertiary-container/15 px-4 py-3 flex items-center justify-between text-light-tertiary font-label text-label-md">
            <span>{actionMsg}</span>
            <button type="button" onClick={() => setActionMsg(null)} className="hover:underline cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {loading || !overview ? (
          <div className="h-48 rounded-lg bg-light-surface-container animate-pulse" />
        ) : activeTab === 'moderation' ? (
          <section className="flex flex-col gap-4">
            <h1 className="font-headline text-headline-md text-light-on-surface">Listing moderation queue</h1>
            {overview.moderationQueue.length === 0 ? (
              <div className="rounded-lg bg-light-surface-container-lowest p-6 text-body-md text-light-on-surface-variant">
                All submitted listings have been reviewed.
              </div>
            ) : (
              overview.moderationQueue.map((item) => (
                <article
                  key={item.id}
                  className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 font-label text-label-sm">
                      <span className={item.status === 'review' ? 'text-light-secondary' : 'text-light-error'}>
                        {item.status === 'review' ? 'Pending review' : 'Rejected'}
                      </span>
                      <span aria-hidden="true" className="text-light-outline">·</span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant">{item.code}</span>
                    </div>
                    <h2 className="font-title text-title-lg text-light-on-surface">
                      {item.title} · {formatINRWhole(item.pricePerDay)}/day
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Submitted by {item.ownerName} · {item.locality} · {item.categoryLabel}
                      {item.moderationReason ? ` · Note: ${item.moderationReason}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleModerate(item.id, 'approve')}
                      className="rounded-full bg-light-primary px-4 py-2 font-label text-label-md text-light-on-primary hover:bg-light-primary-container cursor-pointer"
                    >
                      Approve
                    </button>
                    {item.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => void handleModerate(item.id, 'reject')}
                        className="rounded-full bg-light-surface-container px-4 py-2 font-label text-label-md text-light-error hover:bg-light-error-container/40 cursor-pointer"
                      >
                        Reject
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </section>
        ) : activeTab === 'disputes' ? (
          <section className="flex flex-col gap-4">
            <h1 className="font-headline text-headline-md text-light-on-surface">Disputes &amp; reports</h1>
            {overview.cases.map((c) => (
              <article
                key={c.id}
                className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex flex-col gap-1">
                  <span className={`font-label text-label-sm ${c.status === 'resolved' ? 'text-light-tertiary' : 'text-light-error'}`}>
                    {c.status.toUpperCase()} · <span className="font-mono">{c.code}</span>
                  </span>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    {c.category} · {c.listingTitle}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Rental {c.rentalCode} · Reporter: {c.reporterName} · {c.evidenceSummary}
                  </p>
                  {c.resolutionNote && (
                    <p className="font-body text-body-sm text-light-tertiary">Resolution: {c.resolutionNote}</p>
                  )}
                </div>
                {c.status !== 'resolved' && c.status !== 'closed' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleResolveCase(c.id, 250)}
                      className="rounded-full bg-light-primary px-5 py-2 font-label text-label-md text-light-on-primary cursor-pointer"
                    >
                      Issue ₹250 partial refund
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleResolveCase(c.id, 0)}
                      className="rounded-full bg-light-surface-container px-4 py-2 font-label text-label-md text-light-on-surface cursor-pointer"
                    >
                      Close case
                    </button>
                  </div>
                )}
              </article>
            ))}
          </section>
        ) : activeTab === 'payments' ? (
          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4">
              <h1 className="font-headline text-headline-md text-light-on-surface">Commission &amp; transaction ledger</h1>
              <button
                type="button"
                onClick={() => void handleExportCsv()}
                className="rounded-full bg-light-surface-container-low px-4 py-2 font-label text-label-md text-light-primary hover:bg-light-surface-variant cursor-pointer"
              >
                Export CSV
              </button>
            </div>
            <div className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant/40 font-label text-label-md text-light-on-surface-variant">
                    <th className="py-2 pr-4">Reference</th>
                    <th className="py-2 pr-4">Gross total</th>
                    <th className="py-2 pr-4">Commission</th>
                    <th className="py-2 pr-4">Refund</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                  {overview.payments.map((p) => (
                    <tr key={p.id} className="border-b border-light-outline-variant/20">
                      <td className="py-3 pr-4">{p.reference}</td>
                      <td className="py-3 pr-4">{formatINR(p.amount)}</td>
                      <td className="py-3 pr-4">{formatINR(p.commissionAmount)}</td>
                      <td className="py-3 pr-4">{formatINR(p.refundAmount)}</td>
                      <td className="py-3 font-label text-light-tertiary">{p.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : activeTab === 'users' ? (
          <section className="flex flex-col gap-4">
            <h1 className="font-headline text-headline-md text-light-on-surface">Community accounts</h1>
            <div className="flex flex-col gap-3">
              {overview.users.map((u) => (
                <article
                  key={u.id}
                  className="rounded-lg bg-light-surface-container-lowest p-4 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex items-center justify-between gap-4"
                >
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-title text-title-md text-light-on-surface">
                      {u.displayName} · <span className="font-body text-body-sm text-light-on-surface-variant">{u.locality}</span>
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Status: <span className={u.status === 'active' ? 'text-light-tertiary font-label' : 'text-light-error font-label'}>{u.status}</span> ·{' '}
                      {u.completedRentalsCount} rentals · {u.rating.toFixed(1)} rating
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleUserStatus(u.id, u.status === 'active' ? 'suspended' : 'active')}
                    className={`rounded-full px-4 py-2 font-label text-label-md cursor-pointer ${
                      u.status === 'active'
                        ? 'bg-light-surface-container text-light-error hover:bg-light-error-container/40'
                        : 'bg-light-primary text-light-on-primary'
                    }`}
                  >
                    {u.status === 'active' ? 'Suspend' : 'Reinstate'}
                  </button>
                </article>
              ))}
            </div>
          </section>
        ) : activeTab === 'config' ? (
          <section className="flex flex-col gap-6">
            <h1 className="font-headline text-headline-md text-light-on-surface">Categories &amp; platform fees</h1>
            <form
              onSubmit={(e) => void handleUpdateConfig(e)}
              className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-wrap items-end gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pilot-city" className="font-label text-label-md text-light-on-surface">
                  Service city / pilot location
                </label>
                <input
                  id="pilot-city"
                  type="text"
                  required
                  minLength={2}
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  placeholder="e.g. Bengaluru Pilot Area"
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2 font-body text-body-md w-64"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="comm-rate" className="font-label text-label-md text-light-on-surface">
                  Platform commission rate (%)
                </label>
                <input
                  id="comm-rate"
                  type="number"
                  min={0}
                  max={30}
                  value={commissionInput}
                  onChange={(e) => setCommissionInput(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2 font-mono text-mono-md w-36"
                />
              </div>
              <button
                type="submit"
                className="rounded-full bg-light-primary px-5 py-2.5 font-label text-label-md text-light-on-primary cursor-pointer"
              >
                Save settings
              </button>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">
                Active rule: {overview.config.commissionRuleVersion}
              </span>
            </form>

            <div className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col gap-3">
              <h2 className="font-title text-title-md text-light-on-surface">Item taxonomy</h2>
              {overview.categories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between py-2 border-b border-light-outline-variant/20 last:border-0">
                  <span className="font-body text-body-md text-light-on-surface">{cat.label}</span>
                  <button
                    type="button"
                    onClick={() => void handleToggleCategory(cat)}
                    className={`rounded-full px-4 py-1.5 font-label text-label-sm cursor-pointer ${
                      cat.active ? 'bg-light-tertiary-container/15 text-light-tertiary' : 'bg-light-surface-container text-light-on-surface-variant'
                    }`}
                  >
                    {cat.active ? 'Active' : 'Inactive'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="flex flex-col gap-4">
            <h1 className="font-headline text-headline-md text-light-on-surface">Append-only audit log</h1>
            <ul className="rounded-lg bg-light-surface-container-lowest p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col gap-3 font-body text-body-md">
              {overview.auditLog.map((ev) => (
                <li key={ev.id} className="flex items-center justify-between gap-4 border-b border-light-outline-variant/30 pb-2 last:border-0">
                  <span>
                    <strong>{ev.actorLabel}</strong> · {ev.action.replace(/_/g, ' ')} on{' '}
                    <code className="font-mono text-mono-sm">{ev.targetId}</code> ({ev.reason})
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant shrink-0">
                    {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
