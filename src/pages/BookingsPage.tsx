import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, CheckCircle2, XCircle } from 'lucide-react';
import { LayoutShell } from '../components/LayoutShell.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import type { BookingItem, HotelServiceItem, PageRoute } from '../types/index.ts';

export function BookingsPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { apiFetch } = useAuth();
  const { showToast } = useToast();

  const [services, setServices] = useState<HotelServiceItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [bookingTime, setBookingTime] = useState('19:30');
  const [partySize, setPartySize] = useState(2);
  const [specialRequests, setSpecialRequests] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadServicesAndBookings = useCallback(async () => {
    setLoading(true);
    try {
      const [svcs, bks] = await Promise.all([
        fetch(`/api/services?date=${encodeURIComponent(bookingDate)}&time=${encodeURIComponent(bookingTime)}`).then(
          (r) => r.json() as Promise<HotelServiceItem[]>
        ),
        apiFetch<BookingItem[]>('/api/bookings'),
      ]);
      setServices(svcs);
      if (!selectedServiceId && svcs.length > 0) setSelectedServiceId(String(svcs[0].id));
      setBookings(bks);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load bookings.', 'error');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, bookingDate, bookingTime, selectedServiceId, showToast]);

  useEffect(() => {
    void loadServicesAndBookings();
  }, [loadServicesAndBookings]);

  const selectedService = services.find((s) => String(s.id) === selectedServiceId);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedServiceId) return;
    setSubmitting(true);
    try {
      const created = await apiFetch<BookingItem>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          hotel_service_id: Number(selectedServiceId),
          booking_date: bookingDate,
          booking_time: bookingTime,
          party_size: partySize,
          special_requests: specialRequests,
        }),
      });
      setSpecialRequests('');
      showToast(`Confirmed ${created.service_name} (${created.confirmation_code})`, 'success');
      await loadServicesAndBookings();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Booking failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id: number) => {
    try {
      await apiFetch(`/api/bookings/${id}/cancel`, { method: 'PUT' });
      showToast('Booking cancelled.', 'info');
      await loadServicesAndBookings();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel booking.', 'error');
    }
  };

  const serviceTypes = ['All', 'Restaurant', 'Spa', 'Airport Transfer', 'Facility', 'Additional Service'];
  const visibleServices =
    typeFilter === 'All' ? services : services.filter((s) => s.service_type === typeFilter);

  return (
    <LayoutShell
      mode="guest"
      currentRoute="guest-bookings"
      onNavigate={onNavigate}
      breadcrumb="Guest Portal / Reservations"
      title="Hotel Bookings & Amenities"
    >
      <div className="space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Services Catalog */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <h2 className="text-base font-semibold text-[#0B192C]">Available Services</h2>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {serviceTypes.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      typeFilter === t ? 'bg-white text-[#0B192C] shadow-sm' : 'text-slate-600 hover:text-[#0B192C]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {visibleServices.map((svc) => {
                const isSelected = String(svc.id) === selectedServiceId;
                const remaining = svc.remaining_spots ?? svc.capacity_per_slot;
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => setSelectedServiceId(String(svc.id))}
                    className={`w-full text-left p-4 rounded-xl border transition-colors ${
                      isSelected
                        ? 'border-[#0B192C] bg-[#F8F9FB]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs text-slate-500">
                          {svc.service_type} · {svc.operating_hours} · {svc.location}
                        </p>
                        <p className="text-sm font-semibold text-[#0B192C] mt-1">{svc.name}</p>
                        <p className="text-xs text-slate-600 mt-1">{svc.description}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-semibold text-[#0B192C] font-mono tabular-nums">
                          ${svc.price}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {remaining} spots left
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Booking Form */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sticky top-24">
            <h2 className="text-base font-semibold text-[#0B192C] mb-1">Confirm Reservation</h2>
            <p className="text-xs text-slate-500 mb-5">
              Real-time availability is verified for your selected date and time slot.
            </p>

            <form onSubmit={handleBook} className="space-y-4">
              <div>
                <label htmlFor="bk-service" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Selected Service
                </label>
                <select
                  id="bk-service"
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (${s.price})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="bk-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Date
                  </label>
                  <input
                    id="bk-date"
                    type="date"
                    required
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                  />
                </div>
                <div>
                  <label htmlFor="bk-time" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Time Slot
                  </label>
                  <input
                    id="bk-time"
                    type="time"
                    required
                    value={bookingTime}
                    onChange={(e) => setBookingTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="bk-party" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Party Size / Guests
                </label>
                <input
                  id="bk-party"
                  type="number"
                  min={1}
                  max={12}
                  value={partySize}
                  onChange={(e) => setPartySize(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                />
              </div>

              <div>
                <label htmlFor="bk-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Special Requests / Flight Number
                </label>
                <textarea
                  id="bk-notes"
                  rows={3}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Window table, dietary notes, or arrival flight code..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                />
              </div>

              {selectedService && (
                <div className="p-3.5 rounded-lg bg-[#F8F9FB] border border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-600">
                    Slot capacity remaining: <strong className="tabular-nums">{selectedService.remaining_spots ?? selectedService.capacity_per_slot}</strong>
                  </span>
                  <span className="font-semibold text-[#0B192C] font-mono tabular-nums">
                    Est. $
                    {selectedService.price *
                      (selectedService.service_type === 'Restaurant' || selectedService.service_type === 'Spa'
                        ? partySize
                        : 1)}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B192C] hover:bg-[#132945] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                <CalendarCheck className="w-4 h-4 text-[#D4A634]" aria-hidden="true" />
                <span>{submitting ? 'Verifying Availability...' : 'Confirm Booking'}</span>
              </button>
            </form>
          </section>
        </div>

        {/* Booking History */}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#0B192C] mb-4">Your Booking History</h2>
          {loading ? (
            <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
          ) : bookings.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg text-sm text-slate-600">
              You have no bookings yet. Select a service above to reserve your spot.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 pr-4 font-medium">Code</th>
                    <th className="py-2.5 pr-4 font-medium">Service</th>
                    <th className="py-2.5 pr-4 font-medium">Date &amp; Time</th>
                    <th className="py-2.5 pr-4 font-medium text-right">Party</th>
                    <th className="py-2.5 pr-4 font-medium text-right">Amount</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    <th className="py-2.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-[#F8F9FB]">
                      <td className="py-3 pr-4 font-mono text-xs text-[#0B192C] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#9A7014]" aria-hidden="true" />
                          {b.confirmation_code}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[#0B192C]">{b.service_name}</p>
                        <p className="text-xs text-slate-500">{b.booking_type}</p>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600 tabular-nums">
                        {b.booking_date} · {b.booking_time}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{b.party_size}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">${b.total_amount}</td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="py-3 text-right">
                        {(b.status === 'Pending' || b.status === 'Confirmed') && (
                          <button
                            type="button"
                            onClick={() => void handleCancel(b.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-600 hover:text-rose-700 hover:border-rose-200"
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Cancel</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </LayoutShell>
  );
}
