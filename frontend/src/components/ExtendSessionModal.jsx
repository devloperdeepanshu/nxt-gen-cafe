import React, { useEffect, useMemo, useState } from 'react';
import { Clock, AlertTriangle, CheckCircle2, MessageSquare, X } from 'lucide-react';
import { api } from '../api';
import { createIdempotencyKey, formatCurrency, formatDuration, formatTime } from '../utils/formatters';

const QUICK_OPTIONS = [
  { label: '+15 Minutes', minutes: 15 },
  { label: '+30 Minutes', minutes: 30 },
  { label: '+45 Minutes', minutes: 45 },
  { label: '+1 Hour', minutes: 60 },
  { label: '+2 Hours', minutes: 120 }
];

export default function ExtendSessionModal({ session, staffName, settings, onClose, onExtended }) {
  const [selectedMinutes, setSelectedMinutes] = useState(30);
  const [isCustom, setIsCustom] = useState(false);
  const [customInput, setCustomInput] = useState('45');
  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sendWhatsapp, setSendWhatsapp] = useState(Boolean(settings?.whatsappConnected));
  const [idempotencyKey, setIdempotencyKey] = useState(() => createIdempotencyKey());

  const activeMinutes = useMemo(() => {
    if (!isCustom) return selectedMinutes;
    const parsed = parseInt(customInput, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [isCustom, selectedMinutes, customInput]);

  useEffect(() => {
    setIdempotencyKey(createIdempotencyKey());
  }, [activeMinutes, session._id]);

  useEffect(() => {
    let cancelled = false;
    if (!activeMinutes || activeMinutes < 1) {
      setPreview(null);
      return;
    }

    async function loadPreview() {
      setLoadingPreview(true);
      setError('');
      try {
        const res = await api.previewExtendSession(session._id, {
          additionalMinutes: activeMinutes
        });
        if (!cancelled) setPreview(res.preview);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoadingPreview(false);
      }
    }

    loadPreview();
    return () => {
      cancelled = true;
    };
  }, [session._id, activeMinutes]);

  async function handleConfirm() {
    if (!preview || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await api.extendSession(session._id, {
        additionalMinutes: activeMinutes,
        idempotencyKey,
        staffName,
        actionType: preview.actionType,
        whatsappNotified: sendWhatsapp
      });
      onExtended(res);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  const isExpired = preview?.isExpired;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {isExpired ? 'Reactivate & Extend Session' : 'Extend Gaming Session'}
              </h3>
              <p className="text-xs text-slate-500">
                Server-calculated · {session.stationName} ({formatCurrency(session.hourlyRate)}/hr)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {isExpired && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <span className="font-bold">Session Expired:</span> Confirming will clearly record a{' '}
                <span className="font-bold">Reactivate & Extend</span> action from the current time.
              </div>
            </div>
          )}

          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Select Additional Duration
            </label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {QUICK_OPTIONS.map((opt) => {
                const active = !isCustom && selectedMinutes === opt.minutes;
                return (
                  <button
                    key={opt.minutes}
                    type="button"
                    onClick={() => {
                      setIsCustom(false);
                      setSelectedMinutes(opt.minutes);
                    }}
                    className={`rounded-xl border px-2.5 py-2.5 text-xs font-semibold transition ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setIsCustom(true)}
                className={`rounded-xl border px-2.5 py-2.5 text-xs font-semibold transition ${
                  isCustom
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                }`}
              >
                Custom Duration
              </button>
            </div>

            {isCustom && (
              <div className="mt-3 flex items-center gap-3">
                <label className="text-xs font-medium text-slate-600">Custom Minutes:</label>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  className="w-32 rounded-xl border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  placeholder="Minutes"
                />
                <span className="text-xs text-slate-400">minutes (1 – 1440)</span>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {/* Confirmation Summary */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                Extension Confirmation Summary
              </span>
              {loadingPreview && <span className="text-xs text-slate-400">Calculating...</span>}
            </div>

            {preview ? (
              <div className="grid grid-cols-2 gap-y-2 text-sm">
                <span className="text-slate-500">Customer Name</span>
                <span className="text-right font-semibold text-slate-900">
                  {preview.customerName}{' '}
                  {preview.customerCode && (
                    <span className="ml-1 rounded bg-blue-100 px-1.5 py-0.5 font-mono text-[10px] text-blue-700">
                      {preview.customerCode}
                    </span>
                  )}
                </span>

                <span className="text-slate-500">Station Name</span>
                <span className="text-right font-semibold text-slate-900">
                  {preview.stationName} ({preview.deviceType})
                </span>

                <span className="text-slate-500">Current End Time</span>
                <span className="text-right font-medium text-slate-700">
                  {formatTime(preview.currentEndTime)}
                </span>

                <span className="text-slate-500">Additional Duration</span>
                <span className="text-right font-semibold text-blue-700">
                  +{formatDuration(preview.additionalMinutes)} ({preview.additionalMinutes} min)
                </span>

                <span className="text-slate-500">Additional Charges</span>
                <span className="text-right font-bold text-emerald-700">
                  +{formatCurrency(preview.additionalCharge)}
                </span>

                <span className="text-slate-500">New End Time</span>
                <span className="text-right font-bold text-slate-900">
                  {formatTime(preview.newEndTime)}
                </span>

                <div className="col-span-2 my-1 border-t border-slate-200" />

                <span className="text-base font-bold text-slate-900">Updated Total Bill</span>
                <span className="text-right text-lg font-extrabold text-emerald-700">
                  {formatCurrency(preview.updatedTotalBill)}
                </span>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Enter a valid duration to calculate charges.</p>
            )}
          </div>

          {settings?.whatsappConnected && session.customerMobile && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              <input
                type="checkbox"
                checked={sendWhatsapp}
                onChange={(e) => setSendWhatsapp(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              <MessageSquare className="h-4 w-4 text-emerald-600" />
              <span>Send updated session message on WhatsApp ({session.customerMobile})</span>
            </label>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            CANCEL
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!preview || loadingPreview || submitting}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {submitting ? 'EXTENDING...' : 'CONFIRM EXTENSION'}
          </button>
        </div>
      </div>
    </div>
  );
}
