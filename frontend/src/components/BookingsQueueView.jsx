import React, { useState } from 'react';
import { CalendarCheck, Play, XCircle } from 'lucide-react';
import { api } from '../api';
import { formatCurrency, formatDateTime, formatDuration } from '../utils/formatters';

export default function BookingsQueueView({ bookings, stations = [], onRefresh, onNotify }) {
  const [stationOverrides, setStationOverrides] = useState({});

  async function handleSeat(booking) {
    try {
      const stationId = stationOverrides[booking._id] || booking.stationId;
      const res = await api.seatBooking(booking._id, { stationId });
      onRefresh();
      onNotify?.(
        `Seated ${booking.customerName} on ${res.session.stationName} (${booking.bookingCode}). Timer started!`
      );
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  async function handleCancel(booking) {
    try {
      await api.cancelBooking(booking._id);
      onRefresh();
      onNotify?.(`Booking ${booking.bookingCode} cancelled.`);
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <CalendarCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Customer Booking Requests</h2>
            <p className="text-xs text-slate-500">
              1-click seat customer bookings directly onto live gaming stations.
            </p>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Booking Code</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Station</th>
              <th className="px-4 py-3">Duration</th>
              <th className="px-4 py-3">Preferred Time</th>
              <th className="px-4 py-3 text-right">Est. Bill</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {bookings.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                  No customer booking requests yet. Customers can submit bookings from the portal.
                </td>
              </tr>
            ) : (
              bookings.map((b) => (
                <tr key={b._id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3 font-mono font-bold text-blue-700">{b.bookingCode}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{b.customerName}</div>
                    <div className="text-[11px] text-slate-500">{b.customerMobile}</div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {b.stationName} ({b.deviceType})
                  </td>
                  <td className="px-4 py-3 text-slate-700">{formatDuration(b.durationMinutes)}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDateTime(b.preferredStartTime)}</td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900">
                    {formatCurrency(b.estimatedAmount)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        b.status === 'seated'
                          ? 'bg-emerald-100 text-emerald-700'
                          : b.status === 'cancelled'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {b.status === 'pending' ? (
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        {stations.length > 0 && (
                          <select
                            value={stationOverrides[b._id] || b.stationId}
                            onChange={(e) =>
                              setStationOverrides((prev) => ({ ...prev, [b._id]: e.target.value }))
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700"
                          >
                            {stations.map((st) => (
                              <option key={st._id} value={st._id} disabled={st.status !== 'available'}>
                                {st.name} ({st.status === 'available' ? 'Free' : 'Busy'})
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSeat(b)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          <Play className="h-3 w-3" /> Seat & Start
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancel(b)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <XCircle className="h-3 w-3" /> Cancel
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        {b.handledBy ? `By ${b.handledBy}` : '—'}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
