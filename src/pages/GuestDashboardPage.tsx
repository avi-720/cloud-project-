import { useEffect, useState } from 'react';
import { MessageSquare, Bell, CalendarCheck, Wifi, Clock, MapPin } from 'lucide-react';
import { LayoutShell } from '../components/LayoutShell.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  BookingItem,
  GuestProfile,
  HotelInfo,
  LocalRecommendation,
  PageRoute,
  ServiceRequestItem,
} from '../types/index.ts';

interface DashboardResponse {
  profile: GuestProfile;
  stats: {
    totalRequests: number;
    activeRequests: number;
    confirmedBookings: number;
  };
  activeRequests: ServiceRequestItem[];
  upcomingBookings: BookingItem[];
  hotelInfo: HotelInfo;
  featuredRecommendations: LocalRecommendation[];
}

export function GuestDashboardPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    apiFetch<DashboardResponse>('/api/guest/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, [apiFetch]);

  return (
    <LayoutShell
      mode="guest"
      currentRoute="guest-dashboard"
      onNavigate={onNavigate}
      breadcrumb="Guest Portal / Overview"
      title="Your Stay Dashboard"
      primaryAction={
        <button
          type="button"
          onClick={() => onNavigate('guest-chat')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B192C] hover:bg-[#132945] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <MessageSquare className="w-4 h-4 text-[#D4A634]" aria-hidden="true" />
          <span>Ask AI Concierge</span>
        </button>
      }
    >
      {loading && (
        <div className="space-y-4">
          <div className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-8">
          {/* Room & Stay Banner */}
          <div className="bg-[#0B192C] text-white rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <p className="text-xs font-medium text-[#D4A634]">
                Room {data.profile.room_number || '408'} · {data.profile.room_type || 'Harbor View Suite'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                Welcome, {data.profile.full_name}
              </h2>
              <p className="text-sm text-slate-300 mt-2 tabular-nums">
                Stay Dates: {data.profile.check_in_date} to {data.profile.check_out_date} · Tier: {data.profile.loyalty_tier}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('guest-requests')}
                className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                New Service Request
              </button>
              <button
                type="button"
                onClick={() => onNavigate('guest-bookings')}
                className="px-4 py-2 rounded-lg bg-[#B8860B] hover:bg-[#9A7014] text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Book Amenity
              </button>
            </div>
          </div>

          {/* 3-Column Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Active Service Requests</p>
              <p className="text-3xl font-semibold text-[#0B192C] mt-1 font-mono tabular-nums">
                {data.stats.activeRequests}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {data.stats.totalRequests} total submitted during stay
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Confirmed Reservations</p>
              <p className="text-3xl font-semibold text-[#0B192C] mt-1 font-mono tabular-nums">
                {data.stats.confirmedBookings}
              </p>
              <p className="text-xs text-slate-500 mt-1">Dining, spa, and transfers</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Breakfast &amp; Wi-Fi</p>
              <p className="text-sm font-semibold text-[#0B192C] mt-2 inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#9A7014]" aria-hidden="true" />
                <span className="tabular-nums">{data.hotelInfo?.breakfast_hours}</span>
              </p>
              <p className="text-xs text-slate-500 mt-1 inline-flex items-center gap-1.5">
                <Wifi className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span>Network: {data.hotelInfo?.wifi_network}</span>
              </p>
            </div>
          </div>

          {/* Active Requests & Upcoming Bookings */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-[#0B192C] inline-flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#9A7014]" aria-hidden="true" />
                  <span>Active Service Requests</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('guest-requests')}
                  className="text-xs font-semibold text-[#0B192C] hover:text-[#9A7014]"
                >
                  View All →
                </button>
              </div>
              {data.activeRequests.length === 0 ? (
                <div className="py-8 text-center border border-dashed border-slate-200 rounded-lg">
                  <p className="text-sm text-slate-600">No open service requests right now.</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('guest-requests')}
                    className="mt-3 px-3.5 py-1.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold"
                  >
                    Request Housekeeping or Items
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.activeRequests.map((req) => (
                    <div key={req.id} className="py-3 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0B192C]">{req.category_name}</p>
                        <p className="text-xs text-slate-600 truncate mt-0.5">{req.description}</p>
                      </div>
                      <StatusBadge status={req.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-[#0B192C] inline-flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-[#9A7014]" aria-hidden="true" />
                  <span>Upcoming Bookings</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('guest-bookings')}
                  className="text-xs font-semibold text-[#0B192C] hover:text-[#9A7014]"
                >
                  Manage →
                </button>
              </div>
              {data.upcomingBookings.length === 0 ? (
                <div className="py-8 text-center border border-dashed border-slate-200 rounded-lg">
                  <p className="text-sm text-slate-600">No upcoming dining, spa, or transfer bookings.</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('guest-bookings')}
                    className="mt-3 px-3.5 py-1.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold"
                  >
                    Make a Reservation
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.upcomingBookings.map((bk) => (
                    <div key={bk.id} className="py-3 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0B192C]">{bk.service_name}</p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {bk.booking_date} at {bk.booking_time} · Party of {bk.party_size} · {bk.confirmation_code}
                        </p>
                      </div>
                      <StatusBadge status={bk.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Local Highlights */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-[#0B192C]">Concierge Local Picks</h3>
              <button
                type="button"
                onClick={() => onNavigate('guest-recommendations')}
                className="text-xs font-semibold text-[#0B192C] hover:text-[#9A7014]"
              >
                Explore Directory →
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {data.featuredRecommendations.map((rec) => (
                <div key={rec.id} className="p-4 rounded-lg border border-slate-200 bg-[#F8F9FB]">
                  <p className="text-xs text-slate-500">
                    {rec.category} · <span className="tabular-nums">{rec.distance_from_hotel}</span>
                  </p>
                  <p className="font-semibold text-sm text-[#0B192C] mt-1">{rec.name}</p>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">{rec.description}</p>
                  <p className="text-xs text-slate-500 mt-2 inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#9A7014]" aria-hidden="true" />
                    <span>{rec.location}</span>
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </LayoutShell>
  );
}
