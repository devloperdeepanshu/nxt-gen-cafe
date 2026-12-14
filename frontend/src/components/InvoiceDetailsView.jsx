import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CreditCard,
  Download,
  History,
  Printer,
  RotateCcw,
  Share2
} from 'lucide-react';
import { api } from '../api';
import { formatCurrency, formatDateTime, formatDuration, formatTime } from '../utils/formatters';
import { buildInvoiceShareText, downloadInvoicePdf } from '../utils/exportUtils';

export default function InvoiceDetailsView({ invoiceId, staffName, onBack, onNotify, onInvoiceUpdated }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [showAdjustForm, setShowAdjustForm] = useState(false);

  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('UPI');
  const [payRef, setPayRef] = useState('');

  const [adjType, setAdjType] = useState('refund');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjMethod, setAdjMethod] = useState('Cash');
  const [adjReason, setAdjReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function loadInvoice() {
    setLoading(true);
    try {
      const res = await api.getInvoiceDetails(invoiceId);
      setData(res);
      setPayAmount(String(res.invoice.pendingAmount || ''));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInvoice();
  }, [invoiceId]);

  async function handleRecordPayment(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.recordInvoicePayment(invoiceId, {
        amount: Number(payAmount),
        paymentMethod: payMethod,
        reference: payRef,
        staffName
      });
      setShowPaymentForm(false);
      setPayRef('');
      await loadInvoice();
      onInvoiceUpdated?.();
      onNotify?.('Additional payment recorded.');
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecordAdjustment(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.recordInvoiceAdjustment(invoiceId, {
        type: adjType,
        amount: Number(adjAmount),
        paymentMethod: adjMethod,
        reason: adjReason,
        staffName
      });
      setShowAdjustForm(false);
      setAdjAmount('');
      setAdjReason('');
      await loadInvoice();
      onInvoiceUpdated?.();
      onNotify?.(`${adjType === 'refund' ? 'Refund' : 'Adjustment'} recorded in audit history.`);
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleShare() {
    if (!data?.invoice) return;
    const text = buildInvoiceShareText(data.invoice);
    if (navigator.share) {
      try {
        await navigator.share({ title: `Invoice ${data.invoice.invoiceNumber}`, text });
        return;
      } catch (_err) {}
    }
    await navigator.clipboard.writeText(text);
    onNotify?.('Invoice summary copied to clipboard.');
  }

  if (loading || !data) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading invoice details...
      </div>
    );
  }

  const { invoice, extensions = [], transactions = [], cafeSettings = {} } = data;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Billing History
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadInvoicePdf({ invoice, extensions, transactions, cafeSettings })}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Download className="h-4 w-4" /> Download PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" /> Print Invoice
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Share2 className="h-4 w-4" /> Share Invoice
          </button>
          {invoice.pendingAmount > 0 && (
            <button
              type="button"
              onClick={() => {
                setShowAdjustForm(false);
                setShowPaymentForm((v) => !v);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <CreditCard className="h-4 w-4" /> Record Additional Payment
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowPaymentForm(false);
              setShowAdjustForm((v) => !v);
            }}
            className="flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
          >
            <RotateCcw className="h-4 w-4" /> Refund / Adjustment
          </button>
          <a
            href="#transaction-history-section"
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <History className="h-4 w-4" /> View Transaction History
          </a>
        </div>
      </div>

      {showPaymentForm && (
        <form
          onSubmit={handleRecordPayment}
          className="no-print rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5"
        >
          <h4 className="text-sm font-bold text-emerald-900">
            Record Additional Payment (Pending: {formatCurrency(invoice.pendingAmount)})
          </h4>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              type="number"
              min="0.01"
              max={invoice.pendingAmount}
              step="0.01"
              required
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              placeholder="Amount (₹)"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
            </select>
            <input
              type="text"
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="UPI Ref / Note"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700"
            >
              {submitting ? 'Saving...' : 'Save Payment'}
            </button>
          </div>
        </form>
      )}

      {showAdjustForm && (
        <form
          onSubmit={handleRecordAdjustment}
          className="no-print rounded-2xl border border-amber-200 bg-amber-50/70 p-5"
        >
          <h4 className="text-sm font-bold text-amber-900">
            Record Immutable Refund or Billing Adjustment
          </h4>
          <p className="mt-1 text-xs text-amber-800">
            Original invoice charges are never overwritten. Refunds and adjustments are saved as permanent ledger entries.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-5">
            <select
              value={adjType}
              onChange={(e) => setAdjType(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="refund">Refund</option>
              <option value="adjustment">Bill Adjustment (+/-)</option>
            </select>
            <input
              type="number"
              step="0.01"
              required
              value={adjAmount}
              onChange={(e) => setAdjAmount(e.target.value)}
              placeholder={adjType === 'refund' ? 'Refund Amount (₹)' : 'Adjustment (+/- ₹)'}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
            <select
              value={adjMethod}
              onChange={(e) => setAdjMethod(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
            </select>
            <input
              type="text"
              required
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="Mandatory reason..."
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-bold text-white hover:bg-amber-700"
            >
              {submitting ? 'Recording...' : 'Record Entry'}
            </button>
          </div>
        </form>
      )}

      {/* Printable Invoice Card */}
      <div className="print-only-card rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              {cafeSettings?.cafeName || 'NXT GEN GAMING CAFÉ'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {cafeSettings?.cafeAddress} · {cafeSettings?.cafePhone}
            </p>
          </div>
          <div className="text-right">
            <div className="font-mono text-xl font-extrabold text-blue-700">{invoice.invoiceNumber}</div>
            <div className="mt-1 text-xs text-slate-500">
              Generated: {formatDateTime(invoice.issuedAt)}
            </div>
            <div className="mt-1.5 inline-block rounded-full bg-blue-100 px-3 py-0.5 text-xs font-bold uppercase text-blue-800">
              {invoice.paymentStatus} · {invoice.paymentMethod}
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Customer Details</div>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-base font-bold text-slate-900">{invoice.customerName}</span>
              {invoice.customerCode && (
                <span className="rounded bg-blue-100 px-2 py-0.5 font-mono text-xs font-bold text-blue-700">
                  {invoice.customerCode}
                </span>
              )}
            </div>
            <div className="text-sm text-slate-600">{invoice.customerMobile || 'Walk-in (No Mobile)'}</div>
            <div className="mt-2 text-xs text-slate-500">Handled by: {invoice.staffName}</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Original & Revised Session Window
            </div>
            <div className="mt-2 grid grid-cols-2 gap-y-1 text-xs">
              <span className="text-slate-500">Station & Device:</span>
              <span className="font-bold text-slate-900">
                {invoice.stationName} ({invoice.deviceType})
              </span>
              <span className="text-slate-500">Hourly Rate:</span>
              <span className="text-slate-700">{formatCurrency(invoice.hourlyRate)}/hr</span>
              <span className="text-slate-500">Start Time:</span>
              <span className="text-slate-700">{formatDateTime(invoice.startTime)}</span>
              <span className="text-slate-500">Original End Time:</span>
              <span className="text-slate-700">{formatTime(invoice.originalEndTime)}</span>
              <span className="text-slate-500">Final End Time:</span>
              <span className="font-bold text-blue-700">{formatDateTime(invoice.endTime)}</span>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Session & Extension Charges Breakdown
          </h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Item Description</th>
                  <th className="px-4 py-3">Time Window</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Recorded By</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-3 font-bold text-slate-900">
                    Original Gaming Session ({invoice.stationName})
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {formatTime(invoice.startTime)} → {formatTime(invoice.originalEndTime)}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{formatDuration(invoice.originalMinutes)}</td>
                  <td className="px-4 py-3 text-slate-500">{invoice.staffName}</td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900">
                    {formatCurrency(invoice.originalAmount)}
                  </td>
                </tr>
                {extensions.map((ext, i) => (
                  <tr key={ext._id || i} className="bg-blue-50/40">
                    <td className="px-4 py-3 font-semibold text-blue-800">
                      Extension #{i + 1} ({ext.actionType === 'reactivate' ? 'Reactivated' : 'Extended'})
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatTime(ext.previousEndTime)} → {formatTime(ext.newEndTime)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-blue-700">
                      +{formatDuration(ext.additionalMinutes)}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {ext.extendedBy} · {formatTime(ext.extendedAt)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">
                      +{formatCurrency(ext.calculatedCharge)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <div className="w-full max-w-sm space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Original Amount</span>
              <span className="font-medium text-slate-800">{formatCurrency(invoice.originalAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">
                Extension Charges ({formatDuration(invoice.extendedMinutes)})
              </span>
              <span className="font-semibold text-blue-700">+{formatCurrency(invoice.extensionCharges)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Discounts</span>
              <span className="text-slate-700">-{formatCurrency(invoice.discountAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Taxes ({invoice.taxRate || 0}%)</span>
              <span className="text-slate-700">+{formatCurrency(invoice.taxAmount)}</span>
            </div>
            {(invoice.adjustmentTotal || 0) !== 0 && (
              <div className="flex justify-between">
                <span className="text-amber-700">Recorded Adjustments</span>
                <span className="font-semibold text-amber-700">{formatCurrency(invoice.adjustmentTotal)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold">
              <span className="text-slate-900">Final Payable Amount</span>
              <span className="text-slate-900">{formatCurrency(invoice.finalAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Amount Received</span>
              <span className="font-bold text-emerald-700">{formatCurrency(invoice.amountPaid)}</span>
            </div>
            {(invoice.refundedAmount || 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-purple-700">Refunded</span>
                <span className="font-bold text-purple-700">-{formatCurrency(invoice.refundedAmount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 font-bold">
              <span className="text-slate-700">Outstanding Balance</span>
              <span className={invoice.pendingAmount > 0 ? 'text-amber-600' : 'text-emerald-700'}>
                {formatCurrency(invoice.pendingAmount)}
              </span>
            </div>
          </div>
        </div>

        <div id="transaction-history-section" className="mt-8">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <History className="h-4 w-4 text-blue-600" /> Payment & Adjustment Transaction History
          </h3>
          {transactions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
              No payments or adjustments recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Method</th>
                    <th className="px-4 py-2.5">Reason / Reference</th>
                    <th className="px-4 py-2.5">Recorded By</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((txn) => (
                    <tr key={txn._id}>
                      <td className="px-4 py-2.5 text-slate-600">{formatDateTime(txn.transactionDate)}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            txn.type === 'payment'
                              ? 'bg-emerald-100 text-emerald-700'
                              : txn.type === 'refund'
                              ? 'bg-purple-100 text-purple-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {txn.type}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{txn.paymentMethod}</td>
                      <td className="px-4 py-2.5 text-slate-700">
                        {txn.reason} {txn.reference ? `(${txn.reference})` : ''}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">{txn.recordedBy}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                        {formatCurrency(txn.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
