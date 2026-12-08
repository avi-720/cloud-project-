import React, { useCallback, useEffect, useState } from 'react';
import { Save, Star, Send } from 'lucide-react';
import { LayoutShell } from '../components/LayoutShell.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import type { FeedbackItem, GuestProfile, PageRoute } from '../types/index.ts';

export function GuestProfilePage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { apiFetch } = useAuth();
  const { showToast } = useToast();

  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [nationality, setNationality] = useState('');
  const [preferences, setPreferences] = useState('');
  const [saving, setSaving] = useState(false);

  // Feedback state
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [rating, setRating] = useState(5);
  const [fbCategory, setFbCategory] = useState('Overall Stay');
  const [comment, setComment] = useState('');
  const [submittingFb, setSubmittingFb] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const [prof, fbs] = await Promise.all([
        apiFetch<GuestProfile>('/api/guest/profile'),
        apiFetch<FeedbackItem[]>('/api/guest/feedback'),
      ]);
      setProfile(prof);
      setFullName(prof.full_name || '');
      setPhone(prof.phone || '');
      setNationality(prof.nationality || '');
      setPreferences(prof.preferences || '');
      setFeedbackList(fbs);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load profile.', 'error');
    }
  }, [apiFetch, showToast]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiFetch<GuestProfile>('/api/guest/profile', {
        method: 'PUT',
        body: JSON.stringify({ full_name: fullName, phone, nationality, preferences }),
      });
      setProfile(updated);
      showToast('Guest preferences updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSubmittingFb(true);
    try {
      await apiFetch('/api/guest/feedback', {
        method: 'POST',
        body: JSON.stringify({ rating, category: fbCategory, comment: comment.trim() }),
      });
      setComment('');
      showToast('Thank you for sharing your stay feedback.', 'success');
      await loadProfile();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not submit feedback.', 'error');
    } finally {
      setSubmittingFb(false);
    }
  };

  const amenities: string[] = profile?.amenities_json
    ? (() => {
        try {
          return JSON.parse(profile.amenities_json) as string[];
        } catch {
          return [];
        }
      })()
    : [];

  return (
    <LayoutShell
      mode="guest"
      currentRoute="guest-profile"
      onNavigate={onNavigate}
      breadcrumb="Guest Portal / Profile & Feedback"
      title="Stay Details & Guest Feedback"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Profile Form */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#0B192C] mb-1">Guest Profile &amp; Suite Details</h2>
          {profile && (
            <p className="text-xs text-slate-500 mb-5 tabular-nums">
              Room {profile.room_number} ({profile.room_type}) · Floor {profile.floor} · Check-in {profile.check_in_date} / Check-out {profile.check_out_date}
            </p>
          )}

          {amenities.length > 0 && (
            <div className="mb-5 p-3.5 rounded-lg bg-[#F8F9FB] border border-slate-200">
              <p className="text-xs font-semibold text-[#0B192C] mb-1">Suite Amenities</p>
              <p className="text-xs text-slate-600">{amenities.join(' · ')}</p>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone Number
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                />
              </div>
              <div>
                <label htmlFor="prof-nat" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nationality
                </label>
                <input
                  id="prof-nat"
                  type="text"
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-pref" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Room &amp; Dietary Preferences
              </label>
              <textarea
                id="prof-pref"
                rows={3}
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                placeholder="Pillow preferences, dietary notes, newspaper delivery..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B192C] hover:bg-[#132945] text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
            </button>
          </form>
        </section>

        {/* Feedback & Ratings */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-[#0B192C] mb-1">Guest Feedback &amp; Ratings</h2>
            <p className="text-xs text-slate-500">
              Share your experience with housekeeping, dining, or concierge assistance.
            </p>
          </div>

          <form onSubmit={handleSubmitFeedback} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1.5">Rating</p>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} out of 5`}
                      className="p-1"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= rating ? 'text-[#B8860B] fill-[#B8860B]' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex-1 min-w-[180px]">
                <label htmlFor="fb-cat" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Category
                </label>
                <select
                  id="fb-cat"
                  value={fbCategory}
                  onChange={(e) => setFbCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="Overall Stay">Overall Stay</option>
                  <option value="Housekeeping">Housekeeping</option>
                  <option value="AI Concierge">AI Concierge</option>
                  <option value="Dining & Spa">Dining &amp; Spa</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="fb-comment" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Comments
              </label>
              <textarea
                id="fb-comment"
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Tell us how we can make your stay exceptional..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
              />
            </div>

            <button
              type="submit"
              disabled={submittingFb}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B8860B] hover:bg-[#9A7014] text-white text-xs font-semibold transition-colors disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{submittingFb ? 'Submitting...' : 'Submit Feedback'}</span>
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h3 className="text-xs font-semibold text-slate-500">Your Submitted Reviews</h3>
            {feedbackList.length === 0 ? (
              <p className="text-xs text-slate-500">No feedback submitted yet.</p>
            ) : (
              feedbackList.map((fb) => (
                <div key={fb.id} className="p-3.5 rounded-lg border border-slate-200 bg-[#F8F9FB] text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0B192C]">
                      {fb.category} · {fb.rating}/5
                    </span>
                    <StatusBadge status={fb.status} />
                  </div>
                  <p className="text-slate-700">{fb.comment}</p>
                  {fb.staff_response && (
                    <p className="text-slate-600 pt-1 border-t border-slate-200">
                      <strong>Staff Response:</strong> {fb.staff_response}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </LayoutShell>
  );
}
