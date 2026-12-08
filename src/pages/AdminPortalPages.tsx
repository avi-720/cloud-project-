import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Save, Search } from 'lucide-react';
import { LayoutShell } from '../components/LayoutShell.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import type {
  BookingItem,
  FeedbackItem,
  GuestProfile,
  HotelInfo,
  HotelRoom,
  HotelServiceItem,
  LocalRecommendation,
  PageRoute,
  ServiceRequestItem,
} from '../types/index.ts';

interface AdminDashboardData {
  metrics: {
    totalGuests: number;
    activeRequests: number;
    completedRequests: number;
    pendingBookings: number;
    totalRecommendations: number;
    occupiedRooms: number;
    totalRooms: number;
  };
  recentRequests: ServiceRequestItem[];
  recentBookings: BookingItem[];
  requestsByCategory: Array<{ category: string; count: number }>;
}

export function AdminDashboardView({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<AdminDashboardData>('/api/admin/dashboard')
      .then(setData)
      .finally(() => setLoading(false));
  }, [apiFetch]);

  return (
    <LayoutShell
      mode="admin"
      currentRoute="admin-dashboard"
      onNavigate={onNavigate}
      breadcrumb="Staff Portal / Analytics"
      title="Operations Dashboard"
    >
      {loading && <div className="h-40 bg-white border border-slate-200 rounded-xl animate-pulse" />}

      {data && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Registered Guests</p>
              <p className="text-3xl font-semibold text-[#0B192C] mt-1 font-mono tabular-nums">
                {data.metrics.totalGuests}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Active Requests</p>
              <p className="text-3xl font-semibold text-[#9A7014] mt-1 font-mono tabular-nums">
                {data.metrics.activeRequests}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Active Bookings</p>
              <p className="text-3xl font-semibold text-[#0B192C] mt-1 font-mono tabular-nums">
                {data.metrics.pendingBookings}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Completed Requests</p>
              <p className="text-3xl font-semibold text-emerald-700 mt-1 font-mono tabular-nums">
                {data.metrics.completedRequests}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Room Occupancy</p>
              <p className="text-3xl font-semibold text-[#0B192C] mt-1 font-mono tabular-nums">
                {data.metrics.occupiedRooms}/{data.metrics.totalRooms}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-[#0B192C]">Recent Service Requests</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('admin-requests')}
                  className="text-xs font-semibold text-[#0B192C] hover:text-[#9A7014]"
                >
                  Manage Queue →
                </button>
              </div>
              {data.recentRequests.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No service requests logged yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recentRequests.map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0B192C]">
                          Room {r.room_number} · {r.category_name}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {r.guest_name} — {r.description}
                        </p>
                      </div>
                      <StatusBadge status={r.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-[#0B192C]">Requests by Category</h2>
              </div>
              {data.requestsByCategory.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No category metrics yet.</p>
              ) : (
                <div className="space-y-3">
                  {data.requestsByCategory.map((item) => (
                    <div key={item.category} className="flex items-center justify-between text-sm">
                      <span className="text-slate-700">{item.category}</span>
                      <span className="font-mono tabular-nums font-semibold text-[#0B192C]">
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-6 pt-5 border-t border-slate-200">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-[#0B192C]">Latest Reservations</h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('admin-bookings')}
                    className="text-xs font-semibold text-[#0B192C] hover:text-[#9A7014]"
                  >
                    All Bookings →
                  </button>
                </div>
                {data.recentBookings.length === 0 ? (
                  <p className="text-xs text-slate-500">No bookings recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {data.recentBookings.slice(0, 4).map((b) => (
                      <div key={b.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate text-slate-700">
                          {b.guest_name} · {b.service_name}
                        </span>
                        <StatusBadge status={b.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </LayoutShell>
  );
}

export function AdminGuestsView({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { apiFetch } = useAuth();
  const { showToast } = useToast();
  const [guests, setGuests] = useState<GuestProfile[]>([]);
  const [rooms, setRooms] = useState<HotelRoom[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const [gs, rms] = await Promise.all([
      apiFetch<GuestProfile[]>('/api/admin/guests'),
      fetch('/api/rooms').then((r) => r.json() as Promise<HotelRoom[]>),
    ]);
    setGuests(gs);
    setRooms(rms);
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateGuest = async (id: number, patch: { room_id?: number; loyalty_tier?: string }) => {
    try {
      await apiFetch(`/api/admin/guests/${id}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      showToast('Guest stay updated.', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const filtered = guests.filter(
    (g) =>
      g.full_name.toLowerCase().includes(search.toLowerCase()) ||
      g.email.toLowerCase().includes(search.toLowerCase()) ||
      (g.room_number || '').includes(search)
  );

  return (
    <LayoutShell
      mode="admin"
      currentRoute="admin-guests"
      onNavigate={onNavigate}
      breadcrumb="Staff Portal / Guests"
      title="Guest Management"
    >
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by guest name, email, or room..."
            aria-label="Filter guests"
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-medium">Guest</th>
                <th className="py-2.5 pr-4 font-medium">Room Assignment</th>
                <th className="py-2.5 pr-4 font-medium">Stay Dates</th>
                <th className="py-2.5 pr-4 font-medium">Loyalty Tier</th>
                <th className="py-2.5 font-medium">Preferences</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((g) => (
                <tr key={g.id}>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-[#0B192C]">{g.full_name}</p>
                    <p className="text-xs text-slate-500">{g.email}</p>
                  </td>
                  <td className="py-3 pr-4">
                    <select
                      aria-label={`Room for ${g.full_name}`}
                      value={g.room_id || ''}
                      onChange={(e) => void updateGuest(g.id, { room_id: Number(e.target.value) })}
                      className="px-2.5 py-1.5 rounded-md border border-slate-300 text-xs bg-white"
                    >
                      {rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          Room {r.room_number} ({r.room_type})
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600 tabular-nums">
                    {g.check_in_date} → {g.check_out_date}
                  </td>
                  <td className="py-3 pr-4">
                    <select
                      aria-label={`Loyalty tier for ${g.full_name}`}
                      value={g.loyalty_tier}
                      onChange={(e) => void updateGuest(g.id, { loyalty_tier: e.target.value })}
                      className="px-2.5 py-1.5 rounded-md border border-slate-300 text-xs bg-white"
                    >
                      <option value="Signature">Signature</option>
                      <option value="Gold">Gold</option>
                      <option value="Aurelia Reserve">Aurelia Reserve</option>
                    </select>
                  </td>
                  <td className="py-3 text-xs text-slate-600">{g.preferences || '—'}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    No registered guests found yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </LayoutShell>
  );
}

export function AdminRequestsView({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { apiFetch } = useAuth();
  const { showToast } = useToast();
  const [requests, setRequests] = useState<ServiceRequestItem[]>([]);
  const [filter, setFilter] = useState('All');

  const load = useCallback(async () => {
    const rows = await apiFetch<ServiceRequestItem[]>('/api/admin/requests');
    setRequests(rows);
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (id: number, status: string, assigned_staff?: string) => {
    try {
      await apiFetch(`/api/admin/requests/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status, assigned_staff }),
      });
      showToast(`Request #${id} updated to ${status}.`, 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  };

  const visible = filter === 'All' ? requests : requests.filter((r) => r.status === filter);

  return (
    <LayoutShell
      mode="admin"
      currentRoute="admin-requests"
      onNavigate={onNavigate}
      breadcrumb="Staff Portal / Service Queue"
      title="Service Request Management"
    >
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {['All', 'Pending', 'Accepted', 'In Progress', 'Completed', 'Cancelled'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                filter === st ? 'bg-white text-[#0B192C] shadow-sm' : 'text-slate-600'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-medium">ID / Room</th>
                <th className="py-2.5 pr-4 font-medium">Guest</th>
                <th className="py-2.5 pr-4 font-medium">Request</th>
                <th className="py-2.5 pr-4 font-medium">Priority</th>
                <th className="py-2.5 pr-4 font-medium">Status</th>
                <th className="py-2.5 font-medium">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {visible.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-4 font-mono text-xs tabular-nums">
                    REQ-{r.id} · Rm {r.room_number}
                  </td>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-[#0B192C]">{r.guest_name}</p>
                    <p className="text-xs text-slate-500">{r.guest_email}</p>
                  </td>
                  <td className="py-3 pr-4 max-w-md">
                    <p className="font-medium text-[#0B192C] text-xs">{r.category_name}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{r.description}</p>
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={r.priority} />
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="py-3">
                    <select
                      aria-label={`Status for request ${r.id}`}
                      value={r.status}
                      onChange={(e) => void updateStatus(r.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-md border border-slate-300 text-xs bg-white"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Accepted">Accepted</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    No service requests in this status.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </LayoutShell>
  );
}

export function AdminBookingsView({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { apiFetch } = useAuth();
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<BookingItem[]>([]);

  const load = useCallback(async () => {
    const rows = await apiFetch<BookingItem[]>('/api/admin/bookings');
    setBookings(rows);
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (id: number, status: string) => {
    try {
      await apiFetch(`/api/admin/bookings/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      showToast('Booking status updated.', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update booking.', 'error');
    }
  };

  return (
    <LayoutShell
      mode="admin"
      currentRoute="admin-bookings"
      onNavigate={onNavigate}
      breadcrumb="Staff Portal / Reservations"
      title="Booking Management"
    >
      <div className="bg-white border border-slate-200 rounded-xl p-6 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500">
              <th className="py-2.5 pr-4 font-medium">Code</th>
              <th className="py-2.5 pr-4 font-medium">Guest</th>
              <th className="py-2.5 pr-4 font-medium">Service</th>
              <th className="py-2.5 pr-4 font-medium">Schedule</th>
              <th className="py-2.5 pr-4 font-medium text-right">Party</th>
              <th className="py-2.5 pr-4 font-medium">Status</th>
              <th className="py-2.5 font-medium">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {bookings.map((b) => (
              <tr key={b.id}>
                <td className="py-3 pr-4 font-mono text-xs tabular-nums">{b.confirmation_code}</td>
                <td className="py-3 pr-4">
                  <p className="font-medium text-[#0B192C]">{b.guest_name}</p>
                  <p className="text-xs text-slate-500">Room {b.room_number || '—'}</p>
                </td>
                <td className="py-3 pr-4">
                  <p className="font-medium text-[#0B192C]">{b.service_name}</p>
                  <p className="text-xs text-slate-500">{b.booking_type}</p>
                </td>
                <td className="py-3 pr-4 text-xs text-slate-600 tabular-nums">
                  {b.booking_date} · {b.booking_time}
                </td>
                <td className="py-3 pr-4 text-right font-mono tabular-nums">{b.party_size}</td>
                <td className="py-3 pr-4">
                  <StatusBadge status={b.status} />
                </td>
                <td className="py-3">
                  <select
                    aria-label={`Status for booking ${b.confirmation_code}`}
                    value={b.status}
                    onChange={(e) => void updateStatus(b.id, e.target.value)}
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 text-xs bg-white"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </td>
              </tr>
            ))}
            {bookings.length === 0 && (
              <tr>
                <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                  No reservations recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </LayoutShell>
  );
}

export function AdminCatalogView({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { apiFetch } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState<'recommendations' | 'services' | 'hotel' | 'staff' | 'feedback'>('recommendations');

  // Recommendations state
  const [recs, setRecs] = useState<LocalRecommendation[]>([]);
  const [recName, setRecName] = useState('');
  const [recCategory, setRecCategory] = useState('Restaurants');
  const [recLocation, setRecLocation] = useState('');
  const [recDistance, setRecDistance] = useState('0.5 km');
  const [recHours, setRecHours] = useState('09:00 - 22:00');
  const [recContact, setRecContact] = useState('+1 (555) 234-5500');
  const [recDesc, setRecDesc] = useState('');

  // Services state
  const [services, setServices] = useState<HotelServiceItem[]>([]);
  const [svcName, setSvcName] = useState('');
  const [svcType, setSvcType] = useState('Restaurant');
  const [svcPrice, setSvcPrice] = useState('75');
  const [svcDesc, setSvcDesc] = useState('');

  // Hotel info state
  const [hotelInfo, setHotelInfo] = useState<HotelInfo | null>(null);

  // Staff state
  const [staffList, setStaffList] = useState<Array<{ id: number; full_name: string; email: string; role: string; staff_department: string }>>([]);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffDept, setStaffDept] = useState('Concierge Desk');

  // Feedback state
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  const loadAll = useCallback(async () => {
    const [rData, sData, hData, stData, fbData] = await Promise.all([
      apiFetch<LocalRecommendation[]>('/api/admin/recommendations'),
      apiFetch<HotelServiceItem[]>('/api/admin/services'),
      fetch('/api/hotel-info').then((r) => r.json() as Promise<HotelInfo>),
      apiFetch<Array<{ id: number; full_name: string; email: string; role: string; staff_department: string }>>('/api/admin/staff'),
      apiFetch<FeedbackItem[]>('/api/admin/feedback'),
    ]);
    setRecs(rData);
    setServices(sData);
    setHotelInfo(hData);
    setStaffList(stData);
    setFeedbackList(fbData);
  }, [apiFetch]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAddRec = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/recommendations', {
        method: 'POST',
        body: JSON.stringify({
          name: recName,
          category: recCategory,
          location: recLocation,
          distance_from_hotel: recDistance,
          opening_hours: recHours,
          contact_info: recContact,
          description: recDesc,
          is_featured: true,
        }),
      });
      setRecName('');
      setRecLocation('');
      setRecDesc('');
      showToast('Recommendation added to local guide.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add recommendation.', 'error');
    }
  };

  const handleDeleteRec = async (id: number) => {
    try {
      await apiFetch(`/api/admin/recommendations/${id}`, { method: 'DELETE' });
      showToast('Recommendation removed.', 'info');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/services', {
        method: 'POST',
        body: JSON.stringify({
          name: svcName,
          service_type: svcType,
          price: Number(svcPrice),
          description: svcDesc,
        }),
      });
      setSvcName('');
      setSvcDesc('');
      showToast('Hotel service added.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add service.', 'error');
    }
  };

  const handleSaveHotelInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hotelInfo) return;
    try {
      await apiFetch('/api/admin/hotel-info', {
        method: 'PUT',
        body: JSON.stringify(hotelInfo),
      });
      showToast('Hotel information updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify({
          full_name: staffName,
          email: staffEmail,
          password: staffPassword,
          staff_department: staffDept,
          role: 'staff',
        }),
      });
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
      showToast('Staff member added.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add staff.', 'error');
    }
  };

  const handleReplyFeedback = async (id: number) => {
    const reply = replyDrafts[id] || '';
    try {
      await apiFetch(`/api/admin/feedback/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ staff_response: reply, status: 'Reviewed' }),
      });
      showToast('Feedback response saved.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to respond.', 'error');
    }
  };

  return (
    <LayoutShell
      mode="admin"
      currentRoute="admin-recommendations"
      onNavigate={onNavigate}
      breadcrumb="Staff Portal / Catalog & Settings"
      title="Recommendations, Services & Property"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          {(
            [
              ['recommendations', 'Local Recommendations'],
              ['services', 'Hotel Services'],
              ['hotel', 'Hotel Information'],
              ['staff', 'Staff Directory'],
              ['feedback', 'Guest Feedback'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === key ? 'bg-white text-[#0B192C] shadow-sm' : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'recommendations' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleAddRec} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h2 className="text-base font-semibold text-[#0B192C]">Add Recommendation</h2>
              <input
                type="text"
                required
                value={recName}
                onChange={(e) => setRecName(e.target.value)}
                placeholder="Venue Name"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <select
                value={recCategory}
                onChange={(e) => setRecCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="Restaurants">Restaurants</option>
                <option value="Tourist Attractions">Tourist Attractions</option>
                <option value="Shopping Malls">Shopping Malls</option>
                <option value="Transportation">Transportation</option>
                <option value="Entertainment">Entertainment</option>
                <option value="Emergency Services">Emergency Services</option>
              </select>
              <input
                type="text"
                required
                value={recLocation}
                onChange={(e) => setRecLocation(e.target.value)}
                placeholder="Street Address"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={recDistance}
                  onChange={(e) => setRecDistance(e.target.value)}
                  placeholder="Distance"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
                <input
                  type="text"
                  value={recHours}
                  onChange={(e) => setRecHours(e.target.value)}
                  placeholder="Hours"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <input
                type="text"
                value={recContact}
                onChange={(e) => setRecContact(e.target.value)}
                placeholder="Contact Info"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <textarea
                rows={3}
                required
                value={recDesc}
                onChange={(e) => setRecDesc(e.target.value)}
                placeholder="Short description..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Place</span>
              </button>
            </form>

            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 divide-y divide-slate-100">
              {recs.map((rec) => (
                <div key={rec.id} className="py-3.5 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">
                      {rec.category} · {rec.distance_from_hotel}
                    </p>
                    <p className="font-semibold text-sm text-[#0B192C]">{rec.name}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{rec.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteRec(rec.id)}
                    aria-label={`Delete ${rec.name}`}
                    className="p-2 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'services' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleAddService} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h2 className="text-base font-semibold text-[#0B192C]">Add Hotel Service</h2>
              <input
                type="text"
                required
                value={svcName}
                onChange={(e) => setSvcName(e.target.value)}
                placeholder="Service Name"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <select
                value={svcType}
                onChange={(e) => setSvcType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="Restaurant">Restaurant</option>
                <option value="Spa">Spa</option>
                <option value="Airport Transfer">Airport Transfer</option>
                <option value="Facility">Facility</option>
                <option value="Additional Service">Additional Service</option>
              </select>
              <input
                type="number"
                value={svcPrice}
                onChange={(e) => setSvcPrice(e.target.value)}
                placeholder="Price ($)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <textarea
                rows={3}
                required
                value={svcDesc}
                onChange={(e) => setSvcDesc(e.target.value)}
                placeholder="Description"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Service</span>
              </button>
            </form>

            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 divide-y divide-slate-100">
              {services.map((s) => (
                <div key={s.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">
                      {s.service_type} · {s.operating_hours}
                    </p>
                    <p className="text-sm font-semibold text-[#0B192C]">{s.name}</p>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-semibold text-[#0B192C]">
                    ${s.price}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'hotel' && hotelInfo && (
          <form onSubmit={handleSaveHotelInfo} className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-4">
            <h2 className="text-base font-semibold text-[#0B192C]">Property &amp; Concierge Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Hotel Name</label>
                <input
                  type="text"
                  value={hotelInfo.hotel_name}
                  onChange={(e) => setHotelInfo({ ...hotelInfo, hotel_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={hotelInfo.phone}
                  onChange={(e) => setHotelInfo({ ...hotelInfo, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Check-In Time</label>
                <input
                  type="text"
                  value={hotelInfo.check_in_time}
                  onChange={(e) => setHotelInfo({ ...hotelInfo, check_in_time: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Check-Out Time</label>
                <input
                  type="text"
                  value={hotelInfo.check_out_time}
                  onChange={(e) => setHotelInfo({ ...hotelInfo, check_out_time: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Breakfast Hours</label>
              <input
                type="text"
                value={hotelInfo.breakfast_hours}
                onChange={(e) => setHotelInfo({ ...hotelInfo, breakfast_hours: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
              <input
                type="text"
                value={hotelInfo.address}
                onChange={(e) => setHotelInfo({ ...hotelInfo, address: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>Save Property Details</span>
            </button>
          </form>
        )}

        {tab === 'staff' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleAddStaff} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h2 className="text-base font-semibold text-[#0B192C]">Add Staff Account</h2>
              <input
                type="text"
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="Staff Full Name"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="email"
                required
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="staff@aureliagrand.com"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="password"
                required
                minLength={8}
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                placeholder="Initial password (8+ chars)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="text"
                value={staffDept}
                onChange={(e) => setStaffDept(e.target.value)}
                placeholder="Department"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Create Staff Member</span>
              </button>
            </form>

            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 divide-y divide-slate-100">
              {staffList.map((st) => (
                <div key={st.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#0B192C]">{st.full_name}</p>
                    <p className="text-xs text-slate-500">
                      {st.email} · {st.staff_department || 'Operations'}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-600 capitalize">{st.role}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'feedback' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#0B192C]">Guest Feedback Management</h2>
            {feedbackList.length === 0 ? (
              <p className="text-sm text-slate-500">No guest feedback submitted yet.</p>
            ) : (
              feedbackList.map((fb) => (
                <div key={fb.id} className="p-4 rounded-xl border border-slate-200 bg-[#F8F9FB] space-y-2">
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm font-semibold text-[#0B192C]">
                      {fb.guest_name} (Room {fb.room_number || '—'}) · {fb.category} · {fb.rating}/5
                    </p>
                    <StatusBadge status={fb.status} />
                  </div>
                  <p className="text-sm text-slate-700">{fb.comment}</p>
                  <div className="flex items-center gap-2 pt-2">
                    <input
                      type="text"
                      value={replyDrafts[fb.id] ?? fb.staff_response ?? ''}
                      onChange={(e) => setReplyDrafts({ ...replyDrafts, [fb.id]: e.target.value })}
                      placeholder="Write staff response..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => void handleReplyFeedback(fb.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold"
                    >
                      Save Reply
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </LayoutShell>
  );
}
