import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Play, UserCheck, X } from 'lucide-react';
import { api } from '../api';
import { formatCurrency } from '../utils/formatters';

const DURATION_PRESETS = [
  { label: '30 Mins', minutes: 30 },
  { label: '1 Hour', minutes: 60 },
  { label: '1.5 Hours', minutes: 90 },
  { label: '2 Hours', minutes: 120 },
  { label: '3 Hours', minutes: 180 }
];

export default function StartSessionModal({
  station,
  activeSessions = [],
  staffName,
  settings,
  onClose,
  onStarted
}) {
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [customers, setCustomers] = useState([]);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [isCustom, setIsCustom] = useState(false);
  const [customMinutes, setCustomMinutes] = useState('45');
  const [discountAmount, setDiscountAmount] = useState(0);
  const [taxRate, setTaxRate] = useState(settings?.defaultTaxRate || 0);
  const [advancePaid, setAdvancePaid] = useState(0);
  const [advanceMethod, setAdvanceMethod] = useState('Cash');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getCustomers().then((r) => setCustomers(r.customers || [])).catch(() => {});
  }, []);

  const effectiveMinutes = useMemo(() => {
    if (!isCustom) return durationMinutes;
    const p = parseInt(customMinutes, 10);
    return Number.isFinite(p) && p > 0 ? p : 0;
  }, [isCustom, durationMinutes, customMinutes]);

  const estimatedBill = useMemo(() => {
    const mins = Math.max(effectiveMinutes, Number(settings?.minimumMinutes || 0));
    const base = (station.hourlyRate * mins) / 60;
    const afterMin = Math.max(base, Number(settings?.minimumCharge || 0));
    const taxable = Math.max(0, afterMin - Number(discountAmount || 0));
    const tax = (taxable * Number(taxRate || 0)) / 100;
    return Math.round((taxable + tax) * 100) / 100;
  }, [effectiveMinutes, station.hourlyRate, settings, discountAmount, taxRate]);

  const matchingCustomers = useMemo(() => {
    const q = (customerName || customerMobile).trim().toLowerCase();
    if (!q) return [];
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.mobile && c.mobile.toLowerCase().includes(q)) ||
          (c.customerCode && c.customerCode.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [customers, customerMobile, customerName]);

  const sameNameActiveSessions = useMemo(() => {
    const nameLower = customerName.trim().toLowerCase();
    if (!nameLower) return [];
    return activeSessions.filter(
      (s) => s.customerName && s.customerName.trim().toLowerCase() === nameLower
    );
  }, [activeSessions, customerName]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!customerName.trim() || effectiveMinutes < 1) {
      setError('Customer name and valid duration are required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api.startSession({
        stationId: station._id,
        customerId: selectedCustomerId || undefined,
        customerName: customerName.trim(),
        customerMobile: customerMobile.trim(),
        durationMinutes: effectiveMinutes,
        discountAmount: Number(discountAmount || 0),
        taxRate: Number(taxRate || 0),
        advancePaid: Number(advancePaid || 0),
        advanceMethod,
        staffName,
        notes
      });
      onStarted(res.session);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Start Session · {station.name}</h3>
            <p className="text-xs text-slate-500">
              {station.deviceType} · Rate: {formatCurrency(station.hourlyRate)}/hour
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Customer Name *</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => {
                  setSelectedCustomerId(null);
                  setCustomerName(e.target.value);
                }}
                placeholder="e.g. Arjun Mehta"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Customer Mobile <span className="font-normal text-slate-400">(Optional)</span>
              </label>
              <input
                type="text"
                value={customerMobile}
                onChange={(e) => {
                  setSelectedCustomerId(null);
                  setCustomerMobile(e.target.value);
                }}
                placeholder="Optional phone number"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {selectedCustomerId && (
            <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
              <span className="flex items-center gap-1.5 font-semibold">
                <UserCheck className="h-4 w-4" /> Returning Customer Linked ({customerName})
              </span>
              <button
                type="button"
                onClick={() => setSelectedCustomerId(null)}
                className="font-bold text-blue-700 hover:underline"
              >
                Create New Instead
              </button>
            </div>
          )}

          {!selectedCustomerId && matchingCustomers.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Existing Customers Matching "{customerName || customerMobile}" (click to reuse, or ignore to create new ID)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {matchingCustomers.map((c) => (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() => {
                      setSelectedCustomerId(c._id);
                      setCustomerName(c.name);
                      setCustomerMobile(c.mobile || '');
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 hover:border-blue-500 hover:text-blue-700"
                  >
                    <span className="font-mono font-bold text-blue-700">{c.customerCode || 'ID'}</span> ·{' '}
                    <strong>{c.name}</strong> · {c.mobile || 'Walk-in'} ({c.visitCount || 0} visits)
                  </button>
                ))}
              </div>
            </div>
          )}

          {sameNameActiveSessions.length > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <strong>Same-Name Alert:</strong> "{customerName.trim()}" is already active on{' '}
                {sameNameActiveSessions.map((s) => `${s.stationName} (${s.customerCode || 'Session'})`).join(', ')}. This new session will get its own unique Customer ID & station label to avoid confusion.
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Session Duration</label>
            <div className="grid grid-cols-3 gap-2">
              {DURATION_PRESETS.map((p) => (
                <button
                  key={p.minutes}
                  type="button"
                  onClick={() => {
                    setIsCustom(false);
                    setDurationMinutes(p.minutes);
                  }}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    !isCustom && durationMinutes === p.minutes
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setIsCustom(true)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  isCustom
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                }`}
              >
                Custom
              </button>
            </div>
            {isCustom && (
              <input
                type="number"
                min={1}
                max={1440}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(e.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                placeholder="Enter minutes"
              />
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Discount (₹)</label>
              <input
                type="number"
                min={0}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Tax (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Advance Paid (₹)</label>
              <input
                type="number"
                min={0}
                value={advancePaid}
                onChange={(e) => setAdvancePaid(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          {Number(advancePaid) > 0 && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Advance Method</label>
              <select
                value={advanceMethod}
                onChange={(e) => setAdvanceMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Notes (Optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Controllers, games requested..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <span className="text-sm font-medium text-emerald-900">Estimated Session Bill</span>
            <span className="text-lg font-extrabold text-emerald-700">{formatCurrency(estimatedBill)}</span>
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {submitting ? 'Starting...' : 'Start Session'}
          </button>
        </div>
      </form>
    </div>
  );
}
