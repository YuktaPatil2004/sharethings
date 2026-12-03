import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppShell } from './components/AppShell';
import { BrowsePage } from './pages/BrowsePage';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { MyRentalsPage } from './pages/MyRentalsPage';
import { CreateListingPage } from './pages/CreateListingPage';
import { MyListingsPage } from './pages/MyListingsPage';
import { SignInPage } from './pages/SignInPage';
import { ProfilePage } from './pages/ProfilePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SupportCasePage } from './pages/SupportCasePage';
import { AdminConsolePage } from './pages/AdminConsolePage';

function AppRouter() {
  const { currentPath } = useAuth();
  const cleanPath = currentPath.split('?')[0] || '/';

  if (cleanPath === '/signin') {
    return <SignInPage />;
  }

  if (cleanPath === '/admin') {
    return <AdminConsolePage />;
  }

  if (cleanPath === '/create-listing') {
    return <CreateListingPage />;
  }

  if (cleanPath === '/support') {
    return <SupportCasePage />;
  }

  if (cleanPath.startsWith('/listings/')) {
    const listingId = decodeURIComponent(cleanPath.slice('/listings/'.length));
    if (listingId) {
      return <ListingDetailPage listingId={listingId} />;
    }
  }

  if (cleanPath.startsWith('/checkout/')) {
    const rentalId = decodeURIComponent(cleanPath.slice('/checkout/'.length));
    if (rentalId) {
      return <CheckoutPage rentalId={rentalId} />;
    }
  }

  if (cleanPath === '/my-rentals') {
    return (
      <AppShell>
        <MyRentalsPage />
      </AppShell>
    );
  }

  if (cleanPath === '/my-listings') {
    return (
      <AppShell>
        <MyListingsPage />
      </AppShell>
    );
  }

  if (cleanPath === '/notifications') {
    return (
      <AppShell>
        <NotificationsPage />
      </AppShell>
    );
  }

  if (cleanPath === '/profile') {
    return (
      <AppShell>
        <ProfilePage />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <BrowsePage />
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
