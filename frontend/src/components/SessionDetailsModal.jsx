import React, { useEffect, useState } from 'react';
import { Clock, History, PlusCircle, Receipt, User, X } from 'lucide-react';
import { api } from '../api';
import { formatCurrency, formatDateTime, formatDuration, formatTime } from '../utils/formatters';

export default function SessionDetailsModal({ sessionId, onClose, onOpenExtend, onOpenEnd }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getSessionDetails(sessionId)
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, [sessionId]);

  if (loading || !data) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
        <div className="rounded-2xl border border-slate-200 bg-white px-8 py-6 text-sm text-slate-600 shadow-xl">
          Loading session details...
        </div>
      </div>
    );
  }

  const { session, extensions = [] } = data;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Session Details · {session.stationName}
            </h3>
            <p className="text-xs text-slate-500">
              {session.deviceType} · {formatCurrency(session.hourlyRate)}/hr · Status:{' '}
              <span className="font-bold uppercase text-blue-600">{session.status}</span>
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
                <User className="h-3.5 w-3.5" /> Customer Info
              </div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-slate-900">{session.customerName}</span>
                {session.customerCode && (
                  <span className="rounded bg-blue-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700">
                    {session.customerCode}
                  </span>
                )}
              </div>
              <div className="text-sm text-slate-600">{session.customerMobile || 'Walk-in (No Mobile)'}</div>
              <div className="mt-2 text-xs text-slate-500">Started by: {session.staffName}</div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
                <Clock className="h-3.5 w-3.5" /> Immutable Time Log
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Original Start Time:</span>
                  <span className="font-semibold text-slate-900">{formatTime(session.startTime)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Original End Time:</span>
                  <span className="font-medium text-slate-700">{formatTime(session.originalEndTime)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Current End Time:</span>
                  <span className="font-bold text-blue-700">{formatTime(session.currentEndTime)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Duration:</span>
                  <span className="font-semibold text-slate-900">{formatDuration(session.totalMinutes)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 text-xs font-bold uppercase text-slate-500">Billing Breakdown</div>
            <div className="grid grid-cols-2 gap-y-2 text-sm">
              <span className="text-slate-500">Original Session ({formatDuration(session.originalMinutes)})</span>
              <span className="text-right font-semibold text-slate-900">{formatCurrency(session.originalAmount)}</span>

              <span className="text-slate-500">
                Extensions ({formatDuration(session.extendedMinutes)} · {extensions.length}x)
              </span>
              <span className="text-right font-semibold text-blue-700">
                +{formatCurrency(session.extensionCharges)}
              </span>

              <span className="text-slate-500">Discount</span>
              <span className="text-right text-slate-700">-{formatCurrency(session.discountAmount)}</span>

              <span className="text-slate-500">Tax ({session.taxRate}%)</span>
              <span className="text-right text-slate-700">{formatCurrency(session.taxAmount)}</span>

              <div className="col-span-2 border-t border-slate-200 pt-2" />
              <span className="font-bold text-slate-900">Total Payable Bill</span>
              <span className="text-right text-lg font-extrabold text-emerald-700">
                {formatCurrency(session.totalBill)}
              </span>
            </div>
          </div>

          <div>
            <div className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
              <History className="h-3.5 w-3.5" /> Extension History ({extensions.length})
            </div>
            {extensions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                No time extensions recorded for this session yet.
              </div>
            ) : (
              <div className="space-y-2">
                {extensions.map((ext, idx) => (
                  <div
                    key={ext._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        #{idx + 1} · +{formatDuration(ext.additionalMinutes)}{' '}
                        <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] uppercase text-blue-700">
                          {ext.actionType}
                        </span>
                      </div>
                      <div className="mt-0.5 text-slate-500">
                        {formatTime(ext.previousEndTime)} → {formatTime(ext.newEndTime)} · By{' '}
                        <span className="font-medium text-slate-700">{ext.extendedBy}</span> at{' '}
                        {formatDateTime(ext.extendedAt)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-emerald-700">
                        +{formatCurrency(ext.calculatedCharge)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Bill → {formatCurrency(ext.newTotalBill)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 px-6 py-4">
          {session.status === 'running' && (
            <>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenExtend(session);
                }}
                className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                <PlusCircle className="h-4 w-4" /> Extend Time
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEnd(session);
                }}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Receipt className="h-4 w-4" /> End & Generate Invoice
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
