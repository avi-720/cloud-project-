import React, { useCallback, useEffect, useState } from 'react';
import { Plus, XCircle } from 'lucide-react';
import { LayoutShell } from '../components/LayoutShell.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import type { PageRoute, ServiceCategory, ServiceRequestItem } from '../types/index.ts';

export function ServiceRequestsPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { apiFetch } = useAuth();
  const { showToast } = useToast();

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [requests, setRequests] = useState<ServiceRequestItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);

  const [categoryId, setCategoryId] = useState<string>('');
  const [priority, setPriority] = useState<'Low' | 'Normal' | 'High' | 'Urgent'>('Normal');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, reqs] = await Promise.all([
        fetch('/api/service-categories').then((r) => r.json() as Promise<ServiceCategory[]>),
        apiFetch<ServiceRequestItem[]>(`/api/requests?status=${encodeURIComponent(statusFilter)}`),
      ]);
      setCategories(cats);
      if (!categoryId && cats.length > 0) setCategoryId(String(cats[0].id));
      setRequests(reqs);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load requests.', 'error');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, statusFilter, categoryId, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId || !description.trim()) return;
    setSubmitting(true);
    try {
      await apiFetch('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          category_id: Number(categoryId),
          priority,
          description: description.trim(),
        }),
      });
      setDescription('');
      showToast('Service request dispatched to hotel staff.', 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id: number) => {
    try {
      await apiFetch(`/api/requests/${id}/cancel`, { method: 'PUT' });
      showToast('Service request cancelled.', 'info');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not cancel request.', 'error');
    }
  };

  const filters = ['All', 'Pending', 'Accepted', 'In Progress', 'Completed', 'Cancelled'];

  return (
    <LayoutShell
      mode="guest"
      currentRoute="guest-requests"
      onNavigate={onNavigate}
      breadcrumb="Guest Portal / Housekeeping & Services"
      title="Service Requests"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Request Form */}
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#0B192C] mb-1">Submit a Request</h2>
          <p className="text-xs text-slate-500 mb-5">
            Dispatched directly to housekeeping, valet, or engineering for your room.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="req-category" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Service Category
              </label>
              <select
                id="req-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (~{c.sla_minutes} min)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="req-priority" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Priority
              </label>
              <select
                id="req-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'Low' | 'Normal' | 'High' | 'Urgent')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
              >
                <option value="Low">Low</option>
                <option value="Normal">Normal</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label htmlFor="req-desc" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Details &amp; Timing
              </label>
              <textarea
                id="req-desc"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Please deliver two extra bath towels and a hypoallergenic pillow."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B192C] hover:bg-[#132945] text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{submitting ? 'Submitting...' : 'Submit Request'}</span>
            </button>
          </form>
        </section>

        {/* Request History */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <h2 className="text-base font-semibold text-[#0B192C]">Request History</h2>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {filters.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStatusFilter(f)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === f
                      ? 'bg-white text-[#0B192C] shadow-sm'
                      : 'text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
              <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
            </div>
          ) : requests.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-lg">
              <p className="text-sm text-slate-600">No service requests match this filter.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {requests.map((r) => (
                <div key={r.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono tabular-nums">REQ-{r.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>Room {r.room_number}</span>
                      <span aria-hidden="true">·</span>
                      <span>Priority: {r.priority}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{r.created_at.slice(0, 16)}</span>
                    </div>
                    <p className="text-sm font-semibold text-[#0B192C] mt-1">{r.category_name}</p>
                    <p className="text-sm text-slate-600 mt-0.5">{r.description}</p>
                    {r.assigned_staff && (
                      <p className="text-xs text-slate-500 mt-1">Assigned to: {r.assigned_staff}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <StatusBadge status={r.status} />
                    {(r.status === 'Pending' || r.status === 'Accepted' || r.status === 'In Progress') && (
                      <button
                        type="button"
                        onClick={() => void handleCancel(r.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-600 hover:text-rose-700 hover:border-rose-200 transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </LayoutShell>
  );
}
