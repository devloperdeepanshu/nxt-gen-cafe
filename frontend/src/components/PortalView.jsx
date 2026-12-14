import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Gamepad2,
  Lock,
  Monitor,
  Phone,
  Search,
  ShieldCheck,
  Tv,
  UserCheck
} from 'lucide-react';
import { api } from '../api';
import { formatCurrency, formatDateTime, formatDuration } from '../utils/formatters';

export default function PortalView({ onLoggedIn }) {
  const [mode, setMode] = useState('login'); // 'login' | 'book'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Customer booking state
  const [publicStations, setPublicStations] = useState([]);
  const [cafeInfo, setCafeInfo] = useState({ cafeName: 'NXT GEN GAMING CAFÉ' });
  const [selectedStationId, setSelectedStationId] = useState('');
  const [custName, setCustName] = useState('');
  const [custMobile, setCustMobile] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [preferredTime, setPreferredTime] = useState('');
  const [notes, setNotes] = useState('');
  const [bookingResult, setBookingResult] = useState(null);
  const [bookingError, setBookingError] = useState('');
  const [submittingBooking, setSubmittingBooking] = useState(false);

  const [lookupMobile, setLookupMobile] = useState('');
  const [lookupResults, setLookupResults] = useState([]);
  const [searchedLookup, setSearchedLookup] = useState(false);

  useEffect(() => {
    api
      .getPublicStations()
      .then((res) => {
        setPublicStations(res.stations || []);
        if (res.cafe) setCafeInfo(res.cafe);
        const firstAvail = (res.stations || []).find((s) => s.status === 'available') || res.stations?.[0];
        if (firstAvail) setSelectedStationId(firstAvail._id);
      })
      .catch(() => {});
  }, []);

  const selectedStation = useMemo(
    () => publicStations.find((s) => s._id === selectedStationId),
    [publicStations, selectedStationId]
  );

  const estimatedPrice = useMemo(() => {
    if (!selectedStation) return 0;
    return Math.round(((selectedStation.hourlyRate * Number(durationMinutes || 0)) / 60) * 100) / 100;
  }, [selectedStation, durationMinutes]);

  async function handleAdminLogin(e) {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await api.login({ username, password });
      onLoggedIn(res.token, res.user);
    } catch (err) {
      setLoginError(err.message);
      setLoggingIn(false);
    }
  }

  async function handleBookSubmit(e) {
    e.preventDefault();
    setBookingError('');
    setSubmittingBooking(true);
    try {
      const res = await api.createPublicBooking({
        stationId: selectedStationId,
        customerName: custName,
        customerMobile: custMobile,
        durationMinutes: Number(durationMinutes),
        preferredStartTime: preferredTime || new Date().toISOString(),
        notes
      });
      setBookingResult(res.booking);
      setLookupMobile(custMobile);
    } catch (err) {
      setBookingError(err.message);
    } finally {
      setSubmittingBooking(false);
    }
  }

  async function handleLookup(e) {
    e.preventDefault();
    if (!lookupMobile.trim()) return;
    const res = await api.lookupPublicBookings(lookupMobile.trim());
    setLookupResults(res.bookings || []);
    setSearchedLookup(true);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-blue-50/50 to-indigo-50">
      {/* Top Portal Header */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shadow-blue-600/20">
              <Gamepad2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">{cafeInfo.cafeName}</h1>
              <p className="text-xs text-slate-500">Gaming Lounge POS · Station Booking & Admin Portal</p>
            </div>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                mode === 'login' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Lock className="h-3.5 w-3.5" /> Admin / Staff Login
            </button>
            <button
              type="button"
              onClick={() => setMode('book')}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                mode === 'book' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarCheck className="h-3.5 w-3.5" /> Customer Book Session
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {mode === 'login' ? (
          <div className="mx-auto grid max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl md:grid-cols-5">
            {/* Left Info Panel */}
            <div className="flex flex-col justify-between bg-slate-900 p-8 text-white md:col-span-2">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold text-blue-300">
                  <ShieldCheck className="h-3.5 w-3.5" /> Role-Protected POS
                </div>
                <h2 className="mt-4 text-2xl font-bold leading-snug">
                  Smart Gaming Café Management
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  Sign in as Admin or Staff to manage live PS5, PC & Xbox timers, extend sessions, collect payments, and inspect full MongoDB business analytics.
                </p>
              </div>

              <div className="mt-8 space-y-2.5 rounded-2xl border border-slate-800 bg-slate-800/60 p-4 text-xs">
                <div className="font-semibold text-slate-200">Platform Capabilities</div>
                <ul className="space-y-1.5 text-[11px] text-slate-400">
                  <li>• Live countdown timers & 1-click session extensions</li>
                  <li>• Audit-safe billing history & PDF/Excel invoices</li>
                  <li>• Real-time revenue, station utilization & net profit</li>
                  <li>• Automated MongoDB persistence & JSON backup</li>
                </ul>
              </div>
            </div>

            {/* Right Login Form */}
            <form onSubmit={handleAdminLogin} className="p-8 md:col-span-3">
              <h3 className="text-xl font-bold text-slate-900">Sign in to Dashboard</h3>
              <p className="mt-1 text-xs text-slate-500">
                All billing records, invoices, and analytics require staff authentication.
              </p>

              {loginError && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
                  {loginError}
                </div>
              )}

              <div className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter username"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loggingIn}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-50"
              >
                <UserCheck className="h-4 w-4" />
                {loggingIn ? 'Signing in...' : 'Sign In to Management POS'}
              </button>

              <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
                Are you a customer looking to reserve a gaming rig?{' '}
                <button
                  type="button"
                  onClick={() => setMode('book')}
                  className="font-semibold text-blue-600 hover:underline"
                >
                  Book a Session Here →
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Customer Booking Form */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Book a Gaming Session</h2>
                  <p className="text-xs text-slate-500">
                    Reserve your PS5, Gaming PC, or Xbox station. Our desk staff will seat you right away.
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  {publicStations.filter((s) => s.status === 'available').length} Stations Free Now
                </span>
              </div>

              {bookingResult ? (
                <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                  <h3 className="mt-3 text-lg font-bold text-slate-900">Booking Request Submitted!</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Your booking code is{' '}
                    <span className="font-mono font-bold text-blue-700">{bookingResult.bookingCode}</span>
                  </p>
                  <div className="mt-4 inline-grid grid-cols-2 gap-x-8 gap-y-1 rounded-xl bg-white px-6 py-4 text-left text-xs shadow-sm">
                    <span className="text-slate-500">Station:</span>
                    <span className="font-semibold text-slate-900">{bookingResult.stationName}</span>
                    <span className="text-slate-500">Duration:</span>
                    <span className="font-semibold text-slate-900">
                      {formatDuration(bookingResult.durationMinutes)}
                    </span>
                    <span className="text-slate-500">Estimated Bill:</span>
                    <span className="font-bold text-emerald-700">
                      {formatCurrency(bookingResult.estimatedAmount)}
                    </span>
                  </div>
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => setBookingResult(null)}
                      className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Book Another Session
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleBookSubmit} className="mt-5 space-y-5">
                  {bookingError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                      {bookingError}
                    </div>
                  )}

                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      1. Choose Station
                    </label>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {publicStations.map((st) => {
                        const selected = st._id === selectedStationId;
                        return (
                          <button
                            key={st._id}
                            type="button"
                            onClick={() => setSelectedStationId(st._id)}
                            className={`rounded-2xl border p-3 text-left transition ${
                              selected
                                ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-bold text-slate-900">{st.name}</span>
                              {st.deviceType === 'PS5' ? (
                                <Gamepad2 className="h-4 w-4 text-indigo-600" />
                              ) : st.deviceType === 'Xbox' ? (
                                <Tv className="h-4 w-4 text-emerald-600" />
                              ) : (
                                <Monitor className="h-4 w-4 text-blue-600" />
                              )}
                            </div>
                            <div className="mt-1 flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-700">
                                {formatCurrency(st.hourlyRate)}/hr
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                  st.status === 'available'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-amber-100 text-amber-700'
                                }`}
                              >
                                {st.status === 'available' ? 'Free' : 'Busy'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Your Name *
                      </label>
                      <input
                        required
                        value={custName}
                        onChange={(e) => setCustName(e.target.value)}
                        placeholder="Full name"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Mobile Number *
                      </label>
                      <input
                        required
                        value={custMobile}
                        onChange={(e) => setCustMobile(e.target.value)}
                        placeholder="10-digit mobile number"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Duration
                      </label>
                      <select
                        value={durationMinutes}
                        onChange={(e) => setDurationMinutes(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                      >
                        <option value={30}>30 Minutes</option>
                        <option value={60}>1 Hour</option>
                        <option value={90}>1.5 Hours</option>
                        <option value={120}>2 Hours</option>
                        <option value={180}>3 Hours</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Preferred Arrival (Optional)
                      </label>
                      <input
                        type="datetime-local"
                        value={preferredTime}
                        onChange={(e) => setPreferredTime(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Notes / Game Request
                    </label>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. FIFA 25 with 2 controllers"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-blue-50/70 px-5 py-4">
                    <div>
                      <div className="text-xs font-medium text-slate-600">Estimated Session Total</div>
                      <div className="text-2xl font-bold text-blue-700">
                        {formatCurrency(estimatedPrice)}
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={submittingBooking || !selectedStationId}
                      className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-50"
                    >
                      {submittingBooking ? 'Submitting...' : 'Confirm Booking Request'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Track Booking Sidebar */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Phone className="h-4 w-4 text-blue-600" /> Track Your Booking
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Enter your mobile number to check your booking status.
              </p>

              <form onSubmit={handleLookup} className="mt-4 flex gap-2">
                <input
                  value={lookupMobile}
                  onChange={(e) => setLookupMobile(e.target.value)}
                  placeholder="Mobile number"
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Search className="h-3.5 w-3.5" /> Check
                </button>
              </form>

              <div className="mt-4 space-y-2.5">
                {searchedLookup && lookupResults.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                    No bookings found for this number.
                  </div>
                )}
                {lookupResults.map((b) => (
                  <div key={b._id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-blue-700">{b.bookingCode}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          b.status === 'seated'
                            ? 'bg-emerald-100 text-emerald-700'
                            : b.status === 'cancelled'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>
                    <div className="mt-1 font-semibold text-slate-900">
                      {b.stationName} · {formatDuration(b.durationMinutes)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {formatDateTime(b.preferredStartTime)} · {formatCurrency(b.estimatedAmount)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
