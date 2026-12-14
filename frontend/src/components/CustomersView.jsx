import React, { useEffect, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { api } from '../api';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export default function CustomersView({ refreshTrigger }) {
  const [q, setQ] = useState('');
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getCustomers(q)
      .then((res) => {
        if (active) setCustomers(res.customers || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [q, refreshTrigger]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Customer Directory</h2>
            <p className="text-xs text-slate-500">Permanent customer history, total visits & lifetime spend.</p>
          </div>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search customer or mobile..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Customer ID</th>
              <th className="px-4 py-3">Customer Name</th>
              <th className="px-4 py-3">Mobile Number</th>
              <th className="px-4 py-3 text-right">Completed Visits</th>
              <th className="px-4 py-3 text-right">Lifetime Spend</th>
              <th className="px-4 py-3">Last Visit</th>
              <th className="px-4 py-3">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  Loading customers...
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  No customers found.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-bold text-blue-700">
                    {c.customerCode || '—'}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{c.name}</td>
                  <td className="px-4 py-3 font-mono text-slate-600">
                    {c.mobile || <span className="text-slate-400">Walk-in (No Mobile)</span>}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-blue-700">{c.visitCount || 0}</td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-700">
                    {formatCurrency(c.totalSpent || 0)}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDateTime(c.lastVisit)}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDateTime(c.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
