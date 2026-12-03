import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

interface AppShellProps {
  children: React.ReactNode;
  variant?: 'default' | 'contextual';
  backLabel?: string;
  backPath?: string;
  contextRightLabel?: string;
}

export function AppShell({
  children,
  variant = 'default',
  backLabel = 'Back to Browse',
  backPath = '/',
  contextRightLabel,
}: AppShellProps) {
  const { user, unreadCount, activeCity, activeLocality, currentPath, navigate, signOut } = useAuth();
  const [policyModal, setPolicyModal] = useState<'how' | 'cancel' | null>(null);

  const isBrowse = currentPath === '/' || currentPath.startsWith('/listings/');
  const isRentals = currentPath.startsWith('/my-rentals') || currentPath.startsWith('/checkout');
  const isListings = currentPath.startsWith('/my-listings') || currentPath.startsWith('/create-listing');
  const isNotifications = currentPath.startsWith('/notifications');
  const isProfile = currentPath.startsWith('/profile');

  if (variant === 'contextual') {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant/40">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => navigate(backPath)}
              className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-label text-label-lg text-light-on-surface hover:bg-light-surface-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                arrow_back
              </span>
              <span>{backLabel}</span>
            </button>

            {contextRightLabel && (
              <span className="font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap shrink-0">
                {contextRightLabel}
              </span>
            )}
          </div>
        </header>
        <div className="flex-1 flex flex-col">{children}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Sticky App Shell Header */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-full whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-light-primary text-light-on-primary">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                handshake
              </span>
            </span>
            <span className="font-headline text-headline-sm text-light-on-surface tracking-tight">ShareThings</span>
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-current={isBrowse ? 'page' : undefined}
              className={`rounded-full px-4 py-1.5 font-label text-label-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isBrowse
                  ? 'bg-light-surface-variant text-light-primary'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container'
              }`}
            >
              Browse
            </button>
            <button
              type="button"
              onClick={() => navigate('/my-rentals')}
              aria-current={isRentals ? 'page' : undefined}
              className={`rounded-full px-4 py-1.5 font-label text-label-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isRentals
                  ? 'bg-light-surface-variant text-light-primary'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container'
              }`}
            >
              My rentals
            </button>
            <button
              type="button"
              onClick={() => navigate('/my-listings')}
              aria-current={isListings ? 'page' : undefined}
              className={`rounded-full px-4 py-1.5 font-label text-label-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isListings
                  ? 'bg-light-surface-variant text-light-primary'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container'
              }`}
            >
              My listings
            </button>
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              aria-current={isNotifications ? 'page' : undefined}
              className={`rounded-full px-4 py-1.5 font-label text-label-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                isNotifications
                  ? 'bg-light-surface-variant text-light-primary'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container'
              }`}
            >
              <span>Notifications</span>
              {unreadCount > 0 && (
                <span className="font-mono text-mono-sm text-light-primary tabular-nums">({unreadCount})</span>
              )}
            </button>
            {user && (
              <button
                type="button"
                onClick={() => navigate('/profile')}
                aria-current={isProfile ? 'page' : undefined}
                className={`rounded-full px-4 py-1.5 font-label text-label-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isProfile
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container'
                }`}
              >
                Profile
              </button>
            )}
          </nav>

          {/* Zone 3: Global Actions */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/create-listing')}
              className="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-full bg-light-surface-container-low px-4 py-2 text-light-primary transition-colors hover:bg-light-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_circle_outline
              </span>
              <span className="font-label text-label-lg">List an item</span>
            </button>

            {user ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('/profile')}
                  className="inline-flex items-center gap-2 rounded-full bg-light-surface-variant px-3.5 py-1.5 text-light-primary font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer hover:bg-light-primary hover:text-light-on-primary transition-colors"
                >
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-light-primary text-light-on-primary font-label text-label-sm">
                    {user.avatarInitials}
                  </span>
                  <span>{user.displayName.split(' ')[0]}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="rounded-full px-3 py-2 font-label text-label-md text-light-on-surface-variant hover:bg-light-surface-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/signin')}
                className="inline-flex items-center justify-center rounded-full bg-light-primary px-5 py-2 text-light-on-primary shadow-sm transition-colors hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="font-label text-label-lg">Sign in</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile sub-navigation row */}
        <div className="flex md:hidden items-center gap-1 overflow-x-auto px-4 pb-2.5">
          <button
            type="button"
            onClick={() => navigate('/')}
            className={`rounded-full px-3 py-1 font-label text-label-md whitespace-nowrap shrink-0 ${
              isBrowse ? 'bg-light-surface-variant text-light-primary' : 'text-light-on-surface-variant'
            }`}
          >
            Browse
          </button>
          <button
            type="button"
            onClick={() => navigate('/my-rentals')}
            className={`rounded-full px-3 py-1 font-label text-label-md whitespace-nowrap shrink-0 ${
              isRentals ? 'bg-light-surface-variant text-light-primary' : 'text-light-on-surface-variant'
            }`}
          >
            My rentals
          </button>
          <button
            type="button"
            onClick={() => navigate('/my-listings')}
            className={`rounded-full px-3 py-1 font-label text-label-md whitespace-nowrap shrink-0 ${
              isListings ? 'bg-light-surface-variant text-light-primary' : 'text-light-on-surface-variant'
            }`}
          >
            My listings
          </button>
          <button
            type="button"
            onClick={() => navigate('/notifications')}
            className={`rounded-full px-3 py-1 font-label text-label-md whitespace-nowrap shrink-0 ${
              isNotifications ? 'bg-light-surface-variant text-light-primary' : 'text-light-on-surface-variant'
            }`}
          >
            Notifications{unreadCount > 0 ? ` (${unreadCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => navigate('/create-listing')}
            className="rounded-full px-3 py-1 font-label text-label-md text-light-primary whitespace-nowrap shrink-0"
          >
            + List item
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col">{children}</div>

      {/* Footer */}
      <footer className="mt-12 border-t border-light-outline-variant/40 bg-light-surface-container-low">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-headline text-title-md text-light-on-surface">ShareThings</span>
            <p className="font-body text-body-sm text-light-on-surface-variant text-balance">
              Local peer-to-peer rentals · {activeLocality !== 'all' ? `${activeLocality}, ` : ''}{activeCity}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setPolicyModal('how')}
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
            >
              How it works
            </button>
            <button
              type="button"
              onClick={() => navigate('/support')}
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
            >
              Safety &amp; disputes
            </button>
            <button
              type="button"
              onClick={() => setPolicyModal('cancel')}
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
            >
              Cancellation policy
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
            >
              Admin console
            </button>
          </div>
        </div>
      </footer>

      {policyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl bg-light-surface-container-lowest p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                {policyModal === 'how' ? 'Request, pay, pick up & return' : 'Clear, fair cancellation rules'}
              </h2>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                aria-label="Close policy dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">
              {policyModal === 'how'
                ? '1. Browse verified local listings and request your dates. 2. The owner reviews and accepts or declines. 3. Complete itemized checkout to unlock the exact pickup address. 4. Both parties acknowledge pickup and return to close the rental and unlock community reviews.'
                : 'Cancellations before owner acceptance or payment incur ₹0.00 fee. Confirmed rentals cancelled prior to pickup refund the rental subtotal and security deposit, retaining only the non-refundable platform service fee shown before checkout.'}
            </p>
            <button
              type="button"
              onClick={() => setPolicyModal(null)}
              className="self-end rounded-full bg-light-primary px-5 py-2 font-label text-label-md text-light-on-primary cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
