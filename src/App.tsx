import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ToastProvider } from './context/ToastContext.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { AuthPages } from './pages/AuthPages.tsx';
import { GuestDashboardPage } from './pages/GuestDashboardPage.tsx';
import { ConciergeChatPage } from './pages/ConciergeChatPage.tsx';
import { ServiceRequestsPage } from './pages/ServiceRequestsPage.tsx';
import { BookingsPage } from './pages/BookingsPage.tsx';
import { RecommendationsPage } from './pages/RecommendationsPage.tsx';
import { GuestProfilePage } from './pages/GuestProfilePage.tsx';
import {
  AdminBookingsView,
  AdminCatalogView,
  AdminDashboardView,
  AdminGuestsView,
  AdminRequestsView,
} from './pages/AdminPortalPages.tsx';
import type { PageRoute } from './types/index.ts';

function AppRouter() {
  const { isAuthenticated, isAdmin } = useAuth();
  const [route, setRoute] = useState<PageRoute>('landing');

  const navigate = (next: PageRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Auth guards for protected SPA pages
  const isGuestRoute = route.startsWith('guest-');
  const isAdminRoute = route.startsWith('admin-') && route !== 'admin-login';

  if (isGuestRoute && !isAuthenticated) {
    return <AuthPages mode="login" onNavigate={navigate} />;
  }
  if (isAdminRoute && (!isAuthenticated || !isAdmin)) {
    return <AuthPages mode="admin-login" onNavigate={navigate} />;
  }

  switch (route) {
    case 'landing':
      return <LandingPage onNavigate={navigate} isAuthenticated={isAuthenticated} isAdmin={isAdmin} />;
    case 'login':
      return <AuthPages mode="login" onNavigate={navigate} />;
    case 'register':
      return <AuthPages mode="register" onNavigate={navigate} />;
    case 'admin-login':
      return <AuthPages mode="admin-login" onNavigate={navigate} />;
    case 'guest-dashboard':
      return <GuestDashboardPage onNavigate={navigate} />;
    case 'guest-chat':
      return <ConciergeChatPage onNavigate={navigate} />;
    case 'guest-requests':
      return <ServiceRequestsPage onNavigate={navigate} />;
    case 'guest-bookings':
      return <BookingsPage onNavigate={navigate} />;
    case 'guest-recommendations':
      return <RecommendationsPage onNavigate={navigate} />;
    case 'guest-profile':
      return <GuestProfilePage onNavigate={navigate} />;
    case 'admin-dashboard':
      return <AdminDashboardView onNavigate={navigate} />;
    case 'admin-guests':
      return <AdminGuestsView onNavigate={navigate} />;
    case 'admin-requests':
      return <AdminRequestsView onNavigate={navigate} />;
    case 'admin-bookings':
      return <AdminBookingsView onNavigate={navigate} />;
    case 'admin-recommendations':
      return <AdminCatalogView onNavigate={navigate} />;
    default:
      return <LandingPage onNavigate={navigate} isAuthenticated={isAuthenticated} isAdmin={isAdmin} />;
  }
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ToastProvider>
  );
}
