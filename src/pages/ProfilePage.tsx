import React, { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { UserProfile } from '../types';

export function ProfilePage() {
  const { user, navigate, updateUserLocal, signInAsPilotMember, signOut } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [locality, setLocality] = useState(user?.locality || '');
  const [smsAlerts, setSmsAlerts] = useState(user?.notificationPrefs.smsAlerts ?? true);
  const [inAppUpdates, setInAppUpdates] = useState(user?.notificationPrefs.inAppUpdates ?? true);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportState, setExportState] = useState<string | null>(null);
  const [deleteFeedback, setDeleteFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setLocality(user.locality);
      setSmsAlerts(user.notificationPrefs.smsAlerts);
      setInAppUpdates(user.notificationPrefs.inAppUpdates);
    }
  }, [user]);

  if (!user) {
    return (
      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-12 text-center flex flex-col items-center gap-4">
        <h1 className="font-headline text-headline-md text-light-on-surface">Sign in to manage your profile</h1>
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
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/users/me', {
        method: 'PATCH',
        body: {
          displayName,
          locality,
          notificationPrefs: { emailEssential: true, smsAlerts, inAppUpdates },
        },
      });
      updateUserLocal(res.user);
      setSavedMsg('Changes saved');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    }
  };

  const handleExport = async () => {
    try {
      const res = await apiRequest<{ exportedAt: string; rentalsCount: number; listingsCount: number }>(
        '/api/users/me/export',
        { method: 'POST' }
      );
      setExportState(`Export ready (${res.listingsCount} listings, ${res.rentalsCount} rentals)`);
    } catch {
      setExportState('Export request failed');
    }
  };

  const handleDeleteRequest = async () => {
    setDeleteFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/users/me/delete-request', { method: 'POST' });
      setDeleteFeedback(res.message);
      await signOut();
    } catch (err) {
      setDeleteFeedback(err instanceof Error ? err.message : 'Deletion paused due to open activity.');
    }
  };

  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
      {/* Identity Card */}
      <section className="rounded-xl bg-light-surface-container-lowest p-6 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-headline-md shrink-0">
            {user.avatarInitials}
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-headline text-headline-md text-light-on-surface">{user.displayName}</h1>
              <span className="font-label text-label-sm text-light-tertiary">
                {user.verified ? '· Verified email & phone' : '· Unverified'}
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {user.locality} · Borrower &amp; Lender · {user.rating.toFixed(1)} rating ({user.completedRentalsCount} rentals)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/notifications')}
          className="rounded-full bg-light-surface-container-low px-4 py-2 font-label text-label-md text-light-primary hover:bg-light-surface-variant transition-colors self-start sm:self-auto cursor-pointer"
        >
          View notifications
        </button>
      </section>

      {/* Profile Form */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="rounded-xl bg-light-surface-container-lowest p-6 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex flex-col gap-5"
      >
        <h2 className="font-headline text-headline-sm text-light-on-surface">Public &amp; locality details</h2>
        {errorMsg && <p className="text-body-sm text-light-error">{errorMsg}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prof-name" className="font-label text-label-md text-light-on-surface">
              Display name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prof-locality" className="font-label text-label-md text-light-on-surface">
              Approximate neighbourhood
            </label>
            <input
              id="prof-locality"
              type="text"
              required
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-3 border-t border-light-outline-variant/40">
          <h3 className="font-title text-title-md text-light-on-surface">Notification preferences</h3>
          <label className="flex items-center justify-between gap-4">
            <span className="font-body text-body-md text-light-on-surface-variant">
              Email alerts for rental requests &amp; due reminders (Required)
            </span>
            <input type="checkbox" checked disabled className="rounded text-light-primary border-light-outline-variant" />
          </label>
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="font-body text-body-md text-light-on-surface-variant">SMS pickup &amp; overdue alerts</span>
            <input
              type="checkbox"
              checked={smsAlerts}
              onChange={(e) => setSmsAlerts(e.target.checked)}
              className="rounded text-light-primary focus:ring-light-primary border-light-outline-variant"
            />
          </label>
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="font-body text-body-md text-light-on-surface-variant">In-app lifecycle updates</span>
            <input
              type="checkbox"
              checked={inAppUpdates}
              onChange={(e) => setInAppUpdates(e.target.checked)}
              className="rounded text-light-primary focus:ring-light-primary border-light-outline-variant"
            />
          </label>
        </div>

        <div className="flex items-center justify-between gap-4 pt-3 border-t border-light-outline-variant/40">
          <span className="font-label text-label-md text-light-tertiary">{savedMsg || ''}</span>
          <button
            type="submit"
            className="ml-auto rounded-full bg-light-primary px-6 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-light-primary-container transition-colors cursor-pointer"
          >
            Save profile
          </button>
        </div>
      </form>

      {/* Privacy & Data Rights */}
      <section className="rounded-xl bg-light-surface-container-low p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-title text-title-md text-light-on-surface">Privacy &amp; account data</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Request a copy of your transaction history or account deletion (subject to open dispute holds).
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleExport()}
              disabled={Boolean(exportState)}
              className="rounded-full bg-light-surface-container-lowest px-4 py-2 font-label text-label-md text-light-on-surface shadow-sm hover:bg-light-surface-container transition-colors cursor-pointer disabled:opacity-70"
            >
              {exportState || 'Request data export'}
            </button>
            <button
              type="button"
              onClick={() => void handleDeleteRequest()}
              className="rounded-full bg-light-surface-container-lowest px-4 py-2 font-label text-label-md text-light-error shadow-sm hover:bg-light-error-container/40 transition-colors cursor-pointer"
            >
              Request deletion
            </button>
          </div>
        </div>
        {deleteFeedback && (
          <p className="font-body text-body-sm text-light-error bg-light-error-container/40 rounded-md p-3">
            {deleteFeedback}
          </p>
        )}
      </section>
    </main>
  );
}
