import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest, setAuthToken, setAdminToken, getAuthToken, getAdminToken } from '../lib/api';
import type { UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  isAdminAuthed: boolean;
  unreadCount: number;
  savedIds: string[];
  activeCity: string;
  setActiveCity: (city: string) => void;
  activeLocality: string;
  setActiveLocality: (locality: string) => void;
  currentPath: string;
  navigate: (path: string) => void;
  signInWithToken: (token: string, user: UserProfile) => void;
  signInAsPilotMember: () => Promise<UserProfile>;
  setAdminSession: (token: string) => void;
  signOut: () => Promise<void>;
  refreshNotificationsCount: () => Promise<void>;
  updateUserLocal: (user: UserProfile) => void;
  toggleSavedListing: (listingId: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAdminAuthed, setIsAdminAuthed] = useState<boolean>(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [activeCity, setActiveCity] = useState<string>('Bengaluru Pilot Area');
  const [activeLocality, setActiveLocality] = useState<string>('all');
  const [currentPath, setCurrentPath] = useState<string>(
    () => (window.location.pathname || '/') + (window.location.search || '')
  );

  useEffect(() => {
    apiRequest<{ city?: string }>('/api/health')
      .then((res) => {
        if (res.city) setActiveCity(res.city);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath((window.location.pathname || '/') + (window.location.search || ''));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    const currentFull = (window.location.pathname || '/') + (window.location.search || '');
    if (path !== currentFull) {
      window.history.pushState({}, '', path);
      setCurrentPath(path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const refreshNotificationsCount = useCallback(async () => {
    if (!getAuthToken()) {
      setUnreadCount(0);
      return;
    }
    try {
      const res = await apiRequest<{ unreadCount: number }>('/api/notifications');
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore transient error
    }
  }, []);

  const signInWithToken = useCallback(
    (token: string, nextUser: UserProfile) => {
      setAuthToken(token);
      setUser(nextUser);
      void refreshNotificationsCount();
    },
    [refreshNotificationsCount]
  );

  const signInAsPilotMember = useCallback(async () => {
    const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/demo-member', {
      method: 'POST',
    });
    signInWithToken(res.token, res.user);
    return res.user;
  }, [signInWithToken]);

  const setAdminSession = useCallback((token: string) => {
    setAdminToken(token);
    setIsAdminAuthed(true);
  }, []);

  const signOut = useCallback(async () => {
    try {
      if (getAuthToken()) {
        await apiRequest('/api/auth/logout', { method: 'POST' });
      }
      if (getAdminToken()) {
        await apiRequest('/api/auth/logout', { method: 'POST', useAdminToken: true });
      }
    } catch {
      // ignore
    }
    setAuthToken(null);
    setAdminToken(null);
    setUser(null);
    setIsAdminAuthed(false);
    setUnreadCount(0);
    navigate('/');
  }, [navigate]);

  const updateUserLocal = useCallback((updated: UserProfile) => {
    setUser(updated);
  }, []);

  const toggleSavedListing = useCallback((listingId: string) => {
    setSavedIds((prev) =>
      prev.includes(listingId) ? prev.filter((id) => id !== listingId) : [...prev, listingId]
    );
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAdminAuthed,
        unreadCount,
        savedIds,
        activeCity,
        setActiveCity,
        activeLocality,
        setActiveLocality,
        currentPath,
        navigate,
        signInWithToken,
        signInAsPilotMember,
        setAdminSession,
        signOut,
        refreshNotificationsCount,
        updateUserLocal,
        toggleSavedListing,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
