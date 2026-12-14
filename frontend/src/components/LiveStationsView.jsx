import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Gamepad2,
  Monitor,
  Play,
  Plus,
  PlusCircle,
  Receipt,
  RefreshCw,
  Tv,
  XCircle,
  Info,
  CalendarCheck
} from 'lucide-react';
import { api } from '../api';
import { formatCountdown, formatCurrency, formatDuration, formatTime } from '../utils/formatters';

function DeviceIcon({ type }) {
  if (type === 'PS5') return <Gamepad2 className="h-5 w-5 text-indigo-600" />;
  if (type === 'Xbox') return <Tv className="h-5 w-5 text-emerald-600" />;
  return <Monitor className="h-5 w-5 text-blue-600" />;
}

export default function LiveStationsView({
  stations,
  pendingBookingsCount = 0,
  onGoToBookings,
  onRefresh,
  onStartSession,
  onExtendSession,
  onEndSession,
  onViewSessionDetails,
  onCancelSession
}) {
  const [nowMs, setNowMs] = useState(Date.now());
  const [deviceFilter, setDeviceFilter] = useState('All');
  const [showAddStation, setShowAddStation] = useState(false);
  const [newStation, setNewStation] = useState({
    name: '',
    deviceType: 'PS5',
    hourlyRate: 200,
    specs: ''
  });
  const [addingError, setAddingError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const filteredStations = useMemo(() => {
    if (deviceFilter === 'All') return stations;
    return stations.filter((s) => s.deviceType === deviceFilter);
  }, [stations, deviceFilter]);

  const stats = useMemo(() => {
    const occupied = stations.filter((s) => s.status === 'occupied' && s.activeSessionId);
    const expired = occupied.filter(
      (s) => new Date(s.activeSessionId.currentEndTime).getTime() <= nowMs
    );
    const liveRevenue = occupied.reduce((sum, s) => sum + (s.activeSessionId?.totalBill || 0), 0);
    return {
      total: stations.length,
      occupied: occupied.length,
      available: stations.filter((s) => s.status === 'available').length,
      expired: expired.length,
      liveRevenue
    };
  }, [stations, nowMs]);

  async function handleAddStation(e) {
    e.preventDefault();
    setAddingError('');
    try {
      await api.createStation({
        name: newStation.name,
        deviceType: newStation.deviceType,
        hourlyRate: Number(newStation.hourlyRate),
        specs: newStation.specs
      });
      setShowAddStation(false);
      setNewStation({ name: '', deviceType: 'PS5', hourlyRate: 200, specs: '' });
      onRefresh();
    } catch (err) {
      setAddingError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      {/* Pending Customer Bookings Alert */}
      {pendingBookingsCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 shadow-sm">
          <div className="flex items-center gap-3 text-xs text-amber-900">
            <CalendarCheck className="h-5 w-5 text-amber-600" />
            <span>
              <strong className="font-bold">{pendingBookingsCount} customer booking(s)</strong> waiting to be seated!
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToBookings}
            className="rounded-xl bg-amber-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
          >
            View & Seat Bookings →
          </button>
        </div>
      )}

      {/* Laundry-POS Inspired KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Running Stations</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold text-slate-900">{stats.occupied}</span>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
              of {stats.total} rigs
            </span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Ready / Available</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold text-emerald-600">{stats.available}</span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              Open now
            </span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Overtime / Expired</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className={`text-3xl font-extrabold ${stats.expired > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
              {stats.expired}
            </span>
            <span className="text-xs text-slate-500">Extend or bill</span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Active Open Bills</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold text-blue-600">{formatCurrency(stats.liveRevenue)}</span>
            <span className="text-xs text-slate-500">In progress</span>
          </div>
        </div>
      </div>

      {/* Filter & Actions Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'PS5', 'PC', 'Xbox'].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setDeviceFilter(type)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                deviceFilter === type
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddStation(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" /> Add Station
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Station Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredStations.map((station) => {
          const session = station.status === 'occupied' ? station.activeSessionId : null;
          const countdown = session ? formatCountdown(session.currentEndTime, nowMs) : null;

          return (
            <div
              key={station._id}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition ${
                session
                  ? countdown.expired
                    ? 'border-amber-400 ring-2 ring-amber-400/20'
                    : 'border-blue-300 ring-2 ring-blue-500/10'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100">
                      <DeviceIcon type={station.deviceType} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{station.name}</h3>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          {station.deviceType}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-slate-500">
                        {formatCurrency(station.hourlyRate)}/hour
                      </div>
                    </div>
                  </div>

                  {session ? (
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                        countdown.expired
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {countdown.expired ? 'Expired' : 'Active'}
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold uppercase text-emerald-700">
                      Available
                    </span>
                  )}
                </div>

                {session ? (
                  <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-slate-900">{session.customerName}</span>
                          {session.customerCode && (
                            <span className="rounded bg-blue-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700">
                              {session.customerCode}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {session.customerMobile || 'Walk-in (No Mobile)'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center justify-end gap-1 text-[11px] font-medium text-slate-500">
                          <Clock className="h-3.5 w-3.5" />
                          {countdown.expired ? 'Overtime' : 'Time Left'}
                        </div>
                        <div
                          className={`font-mono text-lg font-extrabold ${
                            countdown.expired ? 'text-amber-600' : 'text-emerald-600'
                          }`}
                        >
                          {countdown.label}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-xl bg-slate-50 p-2">
                        <div className="text-[11px] text-slate-500">Start</div>
                        <div className="font-bold text-slate-800">{formatTime(session.startTime)}</div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2">
                        <div className="text-[11px] text-slate-500">End Time</div>
                        <div className="font-bold text-blue-700">{formatTime(session.currentEndTime)}</div>
                      </div>
                      <div className="rounded-xl bg-emerald-50 p-2">
                        <div className="text-[11px] text-emerald-700">Bill</div>
                        <div className="font-extrabold text-emerald-700">
                          {formatCurrency(session.totalBill)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        Orig: {formatDuration(session.originalMinutes)}
                        {session.extendedMinutes > 0 && (
                          <span className="ml-1.5 rounded bg-blue-100 px-1.5 py-0.5 font-semibold text-blue-700">
                            +{formatDuration(session.extendedMinutes)} ({session.extensionCount}x ext)
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => onViewSessionDetails(session._id)}
                        className="flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-800"
                      >
                        <Info className="h-3.5 w-3.5" /> Details
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-500">
                    Ready for next player.
                  </div>
                )}
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                {session ? (
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => onExtendSession(session)}
                      className={`col-span-2 flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white shadow-sm transition ${
                        countdown.expired
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : 'bg-blue-600 hover:bg-blue-700'
                      }`}
                    >
                      <PlusCircle className="h-4 w-4" />
                      {countdown.expired ? 'Reactivate / Extend' : 'Extend Time'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onEndSession(session)}
                      className="flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                    >
                      <Receipt className="h-3.5 w-3.5" /> Bill
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewSessionDetails(session._id)}
                      className="col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Session Details & History
                    </button>
                    <button
                      type="button"
                      onClick={() => onCancelSession(session)}
                      className="flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onStartSession(station)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                  >
                    <Play className="h-4 w-4" /> Start Gaming Session
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Station Modal */}
      {showAddStation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleAddStation}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-bold text-slate-900">Add Gaming Station</h3>
            {addingError && (
              <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{addingError}</div>
            )}
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Station Name</label>
                <input
                  required
                  value={newStation.name}
                  onChange={(e) => setNewStation({ ...newStation, name: e.target.value })}
                  placeholder="e.g. PS5 04"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Device Type</label>
                  <select
                    value={newStation.deviceType}
                    onChange={(e) => setNewStation({ ...newStation, deviceType: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="PS5">PS5</option>
                    <option value="PC">PC</option>
                    <option value="Xbox">Xbox</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Hourly Rate (₹)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newStation.hourlyRate}
                    onChange={(e) => setNewStation({ ...newStation, hourlyRate: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Specs / Notes</label>
                <input
                  value={newStation.specs}
                  onChange={(e) => setNewStation({ ...newStation, specs: e.target.value })}
                  placeholder="4K TV, 2 Controllers..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddStation(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                Save Station
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
