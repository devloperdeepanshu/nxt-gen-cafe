import React, { useMemo, useState } from 'react';
import { Receipt, X } from 'lucide-react';
import { api } from '../api';
import { formatCurrency, formatDuration } from '../utils/formatters';

export default function EndSessionModal({ session, staffName, onClose, onEnded }) {
  const [discountAmount, setDiscountAmount] = useState(session.discountAmount || 0);
  const [taxRate, setTaxRate] = useState(session.taxRate || 0);

  const previewFinal = useMemo(() => {
    const gross = Number(session.originalAmount) + Number(session.extensionCharges || 0);
    const safeDisc = Math.min(Math.max(0, Number(discountAmount || 0)), gross);
    const taxable = Math.max(0, gross - safeDisc);
    const tax = Math.round(((taxable * Number(taxRate || 0)) / 100) * 100) / 100;
    return Math.round((taxable + tax) * 100) / 100;
  }, [session, discountAmount, taxRate]);

  const [amountPaid, setAmountPaid] = useState(session.totalBill);
  const [paymentMethod, setPaymentMethod] = useState(session.advanceMethod || 'UPI');
  const [notes, setNotes] = useState(session.notes || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await api.endSession(session._id, {
        amountPaid: Number(amountPaid || 0),
        paymentMethod,
        discountAmount: Number(discountAmount || 0),
        taxRate: Number(taxRate || 0),
        staffName,
        notes
      });
      onEnded(res);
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
          <div className="flex items-center gap-2.5">
            <Receipt className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">End Session & Generate Invoice</h3>
              <p className="text-xs text-slate-500">
                {session.stationName} · {session.customerName}
              </p>
            </div>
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

          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <span className="text-slate-500">Original Duration ({formatDuration(session.originalMinutes)})</span>
            <span className="text-right font-semibold text-slate-900">{formatCurrency(session.originalAmount)}</span>

            <span className="text-slate-500">
              Extended ({formatDuration(session.extendedMinutes)} · {session.extensionCount}x)
            </span>
            <span className="text-right font-semibold text-blue-700">
              +{formatCurrency(session.extensionCharges)}
            </span>

            <span className="text-slate-500">Total Gaming Time</span>
            <span className="text-right font-semibold text-slate-800">
              {formatDuration(session.totalMinutes)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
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
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Amount Paid (₹)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              <div className="mt-1 flex gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setAmountPaid(previewFinal)}
                  className="font-semibold text-blue-600 hover:underline"
                >
                  Full ({formatCurrency(previewFinal)})
                </button>
                <button
                  type="button"
                  onClick={() => setAmountPaid(0)}
                  className="font-semibold text-amber-600 hover:underline"
                >
                  Pending (₹0)
                </button>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Closing Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              placeholder="Optional invoice notes"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <div>
              <div className="text-xs font-semibold text-emerald-900">Final Payable Amount</div>
              <div className="text-xs text-slate-600">
                Pending after payment: {formatCurrency(Math.max(0, previewFinal - Number(amountPaid || 0)))}
              </div>
            </div>
            <div className="text-2xl font-extrabold text-emerald-700">{formatCurrency(previewFinal)}</div>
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
            className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            {submitting ? 'Generating Invoice...' : 'End Session & Save Invoice'}
          </button>
        </div>
      </form>
    </div>
  );
}
