import React, { useState } from 'react';
import {
  LayoutDashboard,
  MessageSquare,
  Bell,
  CalendarCheck,
  Compass,
  UserCircle,
  Users,
  ClipboardList,
  LogOut,
  Menu,
  X,
  Building2,
  MapPin,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { PageRoute } from '../types/index.ts';

interface LayoutShellProps {
  mode: 'guest' | 'admin';
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  title: string;
  breadcrumb: string;
  primaryAction?: React.ReactNode;
  children: React.ReactNode;
}

export function LayoutShell({
  mode,
  currentRoute,
  onNavigate,
  title,
  breadcrumb,
  primaryAction,
  children,
}: LayoutShellProps) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const guestNav: Array<{ route: PageRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { route: 'guest-dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { route: 'guest-chat', label: 'AI Concierge', icon: MessageSquare },
    { route: 'guest-requests', label: 'Service Requests', icon: Bell },
    { route: 'guest-bookings', label: 'Bookings', icon: CalendarCheck },
    { route: 'guest-recommendations', label: 'Local Guide', icon: Compass },
    { route: 'guest-profile', label: 'Stay & Profile', icon: UserCircle },
  ];

  const adminNav: Array<{ route: PageRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { route: 'admin-dashboard', label: 'Operations Overview', icon: LayoutDashboard },
    { route: 'admin-guests', label: 'Guest Directory', icon: Users },
    { route: 'admin-requests', label: 'Service Requests', icon: ClipboardList },
    { route: 'admin-bookings', label: 'Reservations', icon: CalendarCheck },
    { route: 'admin-recommendations', label: 'Hotel & Local Catalog', icon: MapPin },
  ];

  const navItems = mode === 'guest' ? guestNav : adminNav;

  const handleNav = (route: PageRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  const handleSignOut = () => {
    logout();
    onNavigate('landing');
  };

  return (
    <div className="min-h-screen flex bg-[#F8F9FB] text-[#0F172A]">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#07111E]/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0B192C] text-white flex flex-col border-r border-white/10 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-6 h-16 border-b border-white/10">
          <button
            type="button"
            onClick={() => handleNav('landing')}
            className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap text-left hover:text-[#D4A634] transition-colors"
          >
            The Aurelia Grand
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-slate-300 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-4 border-b border-white/10">
          <p className="text-xs text-[#D4A634] font-medium">
            {mode === 'guest' ? 'Guest Portal' : 'Staff & Operations'}
          </p>
          <p className="text-sm font-semibold text-white truncate mt-0.5">
            {user?.full_name || 'Guest'}
          </p>
          <p className="text-xs text-slate-300 mt-0.5 font-mono tabular-nums">
            {mode === 'guest'
              ? `Room ${user?.room_number || '408'}`
              : user?.email || 'operations@aureliagrand.com'}
          </p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Portal Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#132945] text-white border border-[#D4A634]/40'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#D4A634]' : 'text-slate-400'}`} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={() => handleNav('landing')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white transition-colors whitespace-nowrap"
          >
            <Building2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            <span>Hotel Overview</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 truncate">{breadcrumb}</p>
              <h1 className="text-lg font-semibold text-[#0B192C] font-sans truncate leading-tight">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {primaryAction}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1200px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
