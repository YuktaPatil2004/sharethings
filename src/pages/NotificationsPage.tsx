import React, { useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { NotificationRecord } from '../types';

export function NotificationsPage() {
  const { user, navigate, signInAsPilotMember, refreshNotificationsCount } = useAuth();
  const [items, setItems] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [allReadDone, setAllReadDone] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ notifications: NotificationRecord[] }>('/api/notifications');
      setItems(res.notifications);
    } catch {
      // handled in UI
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkAllRead = async () => {
    await apiRequest('/api/notifications/mark-all-read', { method: 'POST' });
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setAllReadDone(true);
    void refreshNotificationsCount();
  };

  const handleOpenNotification = async (item: NotificationRecord) => {
    if (!item.read) {
      await apiRequest(`/api/notifications/${item.id}/read`, { method: 'PATCH' });
      void refreshNotificationsCount();
    }
    navigate(item.linkPath || '/my-rentals');
  };

  if (!user) {
    return (
      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-12 text-center flex flex-col items-center gap-4">
        <h1 className="font-headline text-headline-md text-light-on-surface">Sign in to view notifications</h1>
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
            Sign in as Meera Nair
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">Notifications</h1>
        <button
          type="button"
          onClick={() => void handleMarkAllRead()}
          className="rounded-full bg-light-surface-container-low px-4 py-2 font-label text-label-md text-light-primary hover:bg-light-surface-variant transition-colors self-start sm:self-auto cursor-pointer"
        >
          {allReadDone ? 'All caught up' : 'Mark all as read'}
        </button>
      </div>

      {loading ? (
        <div className="h-48 rounded-lg bg-light-surface-container animate-pulse" />
      ) : items.length === 0 ? (
        <div className="rounded-lg bg-light-surface-container-lowest p-8 text-center text-light-on-surface-variant shadow-[0_2px_12px_rgba(28,27,29,0.05)]">
          No notifications yet. Rental requests, approvals, and due reminders appear here.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => void handleOpenNotification(n)}
              className={`text-left rounded-lg p-5 shadow-[0_2px_12px_rgba(28,27,29,0.05)] flex items-start justify-between gap-4 transition-colors cursor-pointer ${
                n.read
                  ? 'bg-light-surface-container-lowest hover:bg-light-surface-container-low'
                  : 'bg-light-surface-variant/35 hover:bg-light-surface-variant/50'
              }`}
            >
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 font-label text-label-sm">
                  <span className={n.read ? 'text-light-on-surface-variant' : 'text-light-primary'}>
                    {n.read ? 'Read' : 'Unread'}
                  </span>
                  <span aria-hidden="true" className="text-light-outline">·</span>
                  <span className="text-light-secondary capitalize">{n.category}</span>
                </div>
                <h2 className="font-title text-title-md text-light-on-surface">{n.title}</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">{n.message}</p>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant shrink-0">
                {new Date(n.createdAt).toLocaleDateString('en-IN')}
              </span>
            </button>
          ))}
        </div>
      )}
    </main>
  );
}
