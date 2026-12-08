import React, { useEffect, useState } from 'react';
import { ArrowLeft, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import type { AuthUser, HotelRoom, PageRoute } from '../types/index.ts';

interface AuthPageProps {
  mode: 'login' | 'register' | 'admin-login';
  onNavigate: (route: PageRoute) => void;
}

export function AuthPages({ mode, onNavigate }: AuthPageProps) {
  const { setSession } = useAuth();
  const { showToast } = useToast();

  // Guest login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Guest registration state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [nationality, setNationality] = useState('');
  const [rooms, setRooms] = useState<HotelRoom[]>([]);
  const [roomId, setRoomId] = useState<string>('');
  const [checkInDate, setCheckInDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [checkOutDate, setCheckOutDate] = useState(
    () => new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10)
  );
  const [preferences, setPreferences] = useState('');

  // Admin status (for first-run inline claim form when no admin account & no env passcode)
  const [adminStatus, setAdminStatus] = useState<{
    hasAdminAccount: boolean;
    envPasscodeConfigured: boolean;
  } | null>(null);
  const [adminClaimName, setAdminClaimName] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setErrorMsg('');
    if (mode === 'register') {
      fetch('/api/rooms')
        .then((r) => (r.ok ? r.json() : []))
        .then((data) => {
          if (Array.isArray(data)) {
            const list = data as HotelRoom[];
            setRooms(list);
            const firstAvailable = list.find((rm) => rm.status === 'Available') || list[0];
            if (firstAvailable) setRoomId(String(firstAvailable.id));
          }
        })
        .catch(() => {});
    }
    if (mode === 'admin-login') {
      fetch('/api/auth/admin-status')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) setAdminStatus(data);
        })
        .catch(() => {});
    }
  }, [mode]);

  const handleGuestLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sign in failed.');
      const user = data.user as AuthUser;
      setSession(data.token, user);
      showToast(`Welcome back, ${user.full_name}`, 'success');
      onNavigate(user.role === 'admin' || user.role === 'staff' ? 'admin-dashboard' : 'guest-dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          email,
          password,
          phone,
          nationality,
          room_id: roomId ? Number(roomId) : undefined,
          check_in_date: checkInDate,
          check_out_date: checkOutDate,
          preferences,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed.');
      setSession(data.token, data.user as AuthUser);
      showToast('Guest stay registered. Welcome to The Aurelia Grand.', 'success');
      onNavigate('guest-dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to register.');
    } finally {
      setSubmitting(false);
    }
  };

  const needsAdminClaim =
    mode === 'admin-login' &&
    adminStatus !== null &&
    !adminStatus.hasAdminAccount &&
    !adminStatus.envPasscodeConfigured;

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const endpoint = needsAdminClaim ? '/api/auth/admin-claim' : '/api/auth/admin-login';
      const payload = needsAdminClaim
        ? { full_name: adminClaimName, email, password }
        : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Staff authentication failed.');
      setSession(data.token, data.user as AuthUser);
      showToast(
        needsAdminClaim ? 'Administrator account created and signed in.' : 'Signed in to Staff Portal.',
        'success'
      );
      onNavigate('admin-dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to authenticate.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] flex flex-col">
      <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#0B192C] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Hotel Overview</span>
        </button>
        <span className="font-display font-bold text-lg text-[#0B192C]">The Aurelia Grand</span>
      </header>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-8">
          {mode === 'login' && (
            <>
              <div className="mb-6">
                <p className="text-xs font-semibold text-[#9A7014] mb-1">Guest Portal</p>
                <h1 className="font-display text-3xl font-bold text-[#0B192C]">Sign in to your stay</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Access room services, reservations, local guides, and the 24/7 AI Concierge.
                </p>
              </div>

              {errorMsg && (
                <div role="alert" className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleGuestLogin} className="space-y-4">
                <div>
                  <label htmlFor="guest-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="guest-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="guest@example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                  />
                </div>
                <div>
                  <label htmlFor="guest-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <input
                    id="guest-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0B192C] hover:bg-[#132945] text-white text-sm font-semibold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="font-semibold text-[#0B192C] hover:text-[#9A7014]"
                >
                  New guest? Register your stay →
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('admin-login')}
                  className="text-slate-500 hover:text-[#0B192C]"
                >
                  Staff Portal Login
                </button>
              </div>
            </>
          )}

          {mode === 'register' && (
            <>
              <div className="mb-6">
                <p className="text-xs font-semibold text-[#9A7014] mb-1">Digital Check-In</p>
                <h1 className="font-display text-3xl font-bold text-[#0B192C]">Register your guest account</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Select your suite and stay dates to activate your personalized concierge.
                </p>
              </div>

              {errorMsg && (
                <div role="alert" className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleRegister} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Elena Vance"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Phone Number
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 555 210 9900"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Email Address
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="elena@example.com"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Password (min. 8 chars)
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-room" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Assigned Suite / Room
                  </label>
                  <select
                    id="reg-room"
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                  >
                    {rooms.map((rm) => (
                      <option key={rm.id} value={rm.id}>
                        Room {rm.room_number} — {rm.room_type} (${rm.rate_per_night}/night · {rm.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-checkin" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Check-In Date
                    </label>
                    <input
                      id="reg-checkin"
                      type="date"
                      value={checkInDate}
                      onChange={(e) => setCheckInDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-checkout" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Check-Out Date
                    </label>
                    <input
                      id="reg-checkout"
                      type="date"
                      value={checkOutDate}
                      onChange={(e) => setCheckOutDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-nat" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Country / Nationality
                    </label>
                    <input
                      id="reg-nat"
                      type="text"
                      value={nationality}
                      onChange={(e) => setNationality(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-pref" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Stay Preferences
                    </label>
                    <input
                      id="reg-pref"
                      type="text"
                      value={preferences}
                      onChange={(e) => setPreferences(e.target.value)}
                      placeholder="e.g. Feather-free pillows"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0B192C] hover:bg-[#132945] text-white text-sm font-semibold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? 'Activating Stay...' : 'Create Guest Account'}</span>
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-slate-200 text-xs text-slate-600">
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="font-semibold text-[#0B192C] hover:text-[#9A7014]"
                >
                  Already registered? Sign in →
                </button>
              </div>
            </>
          )}

          {mode === 'admin-login' && (
            <>
              <div className="mb-6">
                <p className="text-xs font-semibold text-[#9A7014] mb-1">Hotel Operations</p>
                <h1 className="font-display text-3xl font-bold text-[#0B192C]">
                  {needsAdminClaim ? 'Set Up Primary Administrator' : 'Staff & Admin Portal'}
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  {needsAdminClaim
                    ? 'First-time setup: claim the hotel administrator account with a secure password.'
                    : 'Sign in with your staff account or configured operations passcode.'}
                </p>
              </div>

              {errorMsg && (
                <div role="alert" className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleAdminSubmit} className="space-y-4">
                {needsAdminClaim && (
                  <div>
                    <label htmlFor="admin-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Administrator Full Name
                    </label>
                    <input
                      id="admin-name"
                      type="text"
                      required
                      value={adminClaimName}
                      onChange={(e) => setAdminClaimName(e.target.value)}
                      placeholder="Niraj Kuwar"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Staff Email {adminStatus?.envPasscodeConfigured ? '(Optional with Passcode)' : ''}
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required={!adminStatus?.envPasscodeConfigured}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@aureliagrand.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                  />
                </div>

                <div>
                  <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {adminStatus?.envPasscodeConfigured ? 'Staff Password or Passcode' : 'Password'}
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    required
                    minLength={needsAdminClaim ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={needsAdminClaim ? 'Minimum 8 characters' : 'Enter staff password'}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B192C]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0B192C] hover:bg-[#132945] text-white text-sm font-semibold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4 text-[#D4A634]" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Authenticating...'
                      : needsAdminClaim
                        ? 'Claim Administrator Account'
                        : 'Sign In to Staff Console'}
                  </span>
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-slate-200 text-xs text-slate-600">
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="font-semibold text-[#0B192C] hover:text-[#9A7014]"
                >
                  Looking for the Guest Portal? Sign in here →
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
