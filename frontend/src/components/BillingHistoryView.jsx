import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Search, Eye } from 'lucide-react';
import { api, getStoredToken } from '../api';
import { formatCurrency, formatDateTime, formatDuration, formatTime } from '../utils/formatters';
import { exportBillingHistoryExcel } from '../utils/exportUtils';

const DATE_PRESETS = [
  { value: 'all', label: 'All Time' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last7', label: 'Last 7 Days' },
  { value: 'last30', label: 'Last 30 Days' },
  { value: 'thisMonth', label: 'This Month' },
  { value: 'prevMonth', label: 'Previous Month' },
  { value: 'custom', label: 'Custom Date Range' }
];

const STATUS_BADGES = {
  Paid: 'bg-emerald-100 text-emerald-700',
  Partial: 'bg-amber-100 text-amber-800',
  Pending: 'bg-rose-100 text-rose-700',
  Refunded: 'bg-purple-100 text-purple-700'
};

export default function BillingHistoryView({ onOpenInvoice, refreshTrigger }) {
  const [q, setQ] = useState('');
  const [preset, setPreset] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('All');
  const [paymentStatus, setPaymentStatus] = useState('All');
  const [deviceType, setDeviceType] = useState('All');
  const [page, setPage] = useState(1);

  const [data, setData] = useState({
    invoices: [],
    pagination: { page: 1, totalCount: 0, totalPages: 1 },
    summary: { totalBilled: 0, totalPaid: 0, totalPending: 0, totalExtensionCharges: 0 }
  });
  const [loading, setLoading] = useState(false);

  async function loadInvoices() {
    setLoading(true);
    try {
      const res = await api.getInvoices({
        q,
        preset,
        startDate: preset === 'custom' ? startDate : '',
        endDate: preset === 'custom' ? endDate : '',
        paymentMethod,
        paymentStatus,
        deviceType,
        page,
        limit: 25
      });
      setData(res);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInvoices();
  }, [q, preset, startDate, endDate, paymentMethod, paymentStatus, deviceType, page, refreshTrigger]);

  async function handleExportCsv() {
    const qs = new URLSearchParams({
      q,
      preset,
      startDate: preset === 'custom' ? startDate : '',
      endDate: preset === 'custom' ? endDate : '',
      paymentMethod,
      paymentStatus,
      deviceType
    });
    const res = await fetch(`/api/invoices/export?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${getStoredToken()}` }
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `billing-history-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleExportExcel() {
    const json = await api.exportInvoicesJson({
      q,
      preset,
      startDate: preset === 'custom' ? startDate : '',
      endDate: preset === 'custom' ? endDate : '',
      paymentMethod,
      paymentStatus,
      deviceType
    });
    exportBillingHistoryExcel(json.invoices || []);
  }

  const { invoices, pagination, summary } = data;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Billed</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">{formatCurrency(summary.totalBilled)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Amount Paid</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-600">{formatCurrency(summary.totalPaid)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Pending Balance</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-600">{formatCurrency(summary.totalPending)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Extension Revenue</div>
          <div className="mt-1 text-2xl font-extrabold text-blue-600">
            {formatCurrency(summary.totalExtensionCharges)}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[260px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setPage(1);
                setQ(e.target.value);
              }}
              placeholder="Search customer, mobile, invoice #, or station..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-6">
          <select
            value={preset}
            onChange={(e) => {
              setPage(1);
              setPreset(e.target.value);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            {DATE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          <select
            value={deviceType}
            onChange={(e) => {
              setPage(1);
              setDeviceType(e.target.value);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="All">All Devices</option>
            <option value="PS5">PS5</option>
            <option value="PC">PC</option>
            <option value="Xbox">Xbox</option>
          </select>

          <select
            value={paymentMethod}
            onChange={(e) => {
              setPage(1);
              setPaymentMethod(e.target.value);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="All">All Methods</option>
            <option value="Cash">Cash</option>
            <option value="UPI">UPI</option>
            <option value="Card">Card</option>
            <option value="Split">Split</option>
            <option value="Pending">Pending</option>
          </select>

          <select
            value={paymentStatus}
            onChange={(e) => {
              setPage(1);
              setPaymentStatus(e.target.value);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="All">All Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Pending">Pending</option>
            <option value="Refunded">Refunded</option>
          </select>

          {preset === 'custom' && (
            <>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-700"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-700"
              />
            </>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-3">Invoice #</th>
                <th className="px-3 py-3">Customer & Mobile</th>
                <th className="px-3 py-3">Device / Station</th>
                <th className="px-3 py-3">Start → End</th>
                <th className="px-3 py-3">Orig / Ext / Total</th>
                <th className="px-3 py-3 text-right">Orig Amt</th>
                <th className="px-3 py-3 text-right">Ext Chg</th>
                <th className="px-3 py-3 text-right">Disc / Tax</th>
                <th className="px-3 py-3 text-right">Final Bill</th>
                <th className="px-3 py-3 text-right">Paid / Pending</th>
                <th className="px-3 py-3">Method & Status</th>
                <th className="px-3 py-3">Staff & Date</th>
                <th className="px-3 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={13} className="px-4 py-8 text-center text-slate-400">
                    Loading billing history...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-4 py-8 text-center text-slate-400">
                    No billing records found for the selected filters.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr
                    key={inv._id}
                    onClick={() => onOpenInvoice(inv._id)}
                    className="cursor-pointer transition hover:bg-blue-50/40"
                  >
                    <td className="whitespace-nowrap px-3 py-3 font-mono font-bold text-blue-700">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900">{inv.customerName}</span>
                        {inv.customerCode && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                            {inv.customerCode}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {inv.customerMobile || 'Walk-in'}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <div className="font-semibold text-slate-800">{inv.stationName}</div>
                      <div className="text-[11px] text-slate-500">{inv.deviceType}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                      <div>{formatTime(inv.startTime)}</div>
                      <div className="text-[11px] text-slate-400">→ {formatTime(inv.endTime)}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                      <div className="font-semibold">{formatDuration(inv.totalMinutes)}</div>
                      <div className="text-[11px] text-slate-400">
                        {formatDuration(inv.originalMinutes)} + {formatDuration(inv.extendedMinutes)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right text-slate-700">
                      {formatCurrency(inv.originalAmount)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-blue-700">
                      {formatCurrency(inv.extensionCharges)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right text-slate-500">
                      <div>-{formatCurrency(inv.discountAmount)}</div>
                      <div>+{formatCurrency(inv.taxAmount)}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-extrabold text-slate-900">
                      {formatCurrency(inv.finalAmount)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">
                      <div className="font-bold text-emerald-700">{formatCurrency(inv.amountPaid)}</div>
                      {inv.pendingAmount > 0 && (
                        <div className="text-[11px] font-semibold text-amber-600">
                          Due: {formatCurrency(inv.pendingAmount)}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          STATUS_BADGES[inv.paymentStatus] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {inv.paymentStatus}
                      </span>
                      <div className="mt-0.5 text-[11px] text-slate-500">{inv.paymentMethod}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <div className="font-medium text-slate-700">{inv.staffName}</div>
                      <div className="text-[11px] text-slate-400">{formatDateTime(inv.issuedAt)}</div>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenInvoice(inv._id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-600 hover:text-white"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-500">
          <span>
            Showing {invoices.length} of {pagination.totalCount} invoices
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1 font-semibold text-slate-700 disabled:opacity-40"
            >
              Prev
            </button>
            <span>
              Page {pagination.page} / {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1 font-semibold text-slate-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
