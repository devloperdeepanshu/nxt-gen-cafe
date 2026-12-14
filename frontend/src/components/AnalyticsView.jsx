import React, { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar, Pie, Doughnut } from 'react-chartjs-2';
import { api } from '../api';
import { formatCurrency, formatDuration } from '../utils/formatters';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
);

const CHART_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { labels: { color: '#475569', font: { size: 11, weight: 'bold' } } }
  },
  scales: {
    x: { ticks: { color: '#64748b' }, grid: { color: 'rgba(15, 23, 42, 0.05)' } },
    y: { ticks: { color: '#64748b' }, grid: { color: 'rgba(15, 23, 42, 0.05)' } }
  }
};

const PIE_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: 'bottom', labels: { color: '#475569', font: { size: 11, weight: 'bold' } } }
  }
};

export default function AnalyticsView({ refreshTrigger }) {
  const [preset, setPreset] = useState('thisMonth');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await api.getAnalyticsOverview({
          preset,
          startDate: preset === 'custom' ? startDate : '',
          endDate: preset === 'custom' ? endDate : ''
        });
        if (active) setData(res);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [preset, startDate, endDate, refreshTrigger]);

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
        Computing real-time MongoDB analytics...
      </div>
    );
  }
  if (!data) return null;

  const { revenue, devices, sessions, payments, customers, financial, charts } = data;

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Business Analytics & Financial Reports</h2>
          <p className="text-xs text-slate-500">
            Live MongoDB aggregation · Single source of truth · No double counting
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="last7">Last 7 Days</option>
            <option value="last30">Last 30 Days</option>
            <option value="thisMonth">This Month</option>
            <option value="prevMonth">Previous Month</option>
            <option value="all">All Time</option>
            <option value="custom">Custom Range</option>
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

      {/* Revenue Analytics */}
      <section className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700">Revenue Analytics</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <MetricCard label="Today's Total Revenue" value={formatCurrency(revenue.today)} accent="emerald" />
          <MetricCard label="Yesterday's Revenue" value={formatCurrency(revenue.yesterday)} />
          <MetricCard label="This Week's Revenue" value={formatCurrency(revenue.thisWeek)} />
          <MetricCard label="This Month's Revenue" value={formatCurrency(revenue.thisMonth)} accent="blue" />
          <MetricCard label="Previous Month's Revenue" value={formatCurrency(revenue.previousMonth)} />
          <MetricCard label="Selected Period Revenue" value={formatCurrency(revenue.selectedPeriod)} accent="emerald" />
          <MetricCard label="Avg Daily Revenue" value={formatCurrency(revenue.averageDailyRevenue)} />
          <MetricCard label="Avg Revenue / Customer" value={formatCurrency(revenue.averageRevenuePerCustomer)} />
        </div>
      </section>

      {/* Financial Reports */}
      <section className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Financial Reports (Recorded Revenue vs Expenses)
        </h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <MetricCard label="Total Revenue" value={formatCurrency(financial.totalRevenue)} accent="emerald" />
          <MetricCard label="Total Expenses" value={formatCurrency(financial.totalExpenses)} accent="rose" />
          <MetricCard
            label="Estimated Net Profit"
            value={formatCurrency(financial.estimatedNetProfit)}
            accent={financial.estimatedNetProfit >= 0 ? 'emerald' : 'rose'}
          />
          <MetricCard label="Outstanding Payments" value={formatCurrency(financial.outstandingPayments)} accent="amber" />
        </div>
      </section>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h4 className="mb-3 text-sm font-bold text-slate-900">Daily Revenue Line Chart</h4>
          <div className="h-64">
            <Line
              options={CHART_OPTIONS}
              data={{
                labels: charts.dailyRevenue.map((d) => d.date),
                datasets: [
                  {
                    label: 'Revenue (₹)',
                    data: charts.dailyRevenue.map((d) => d.revenue),
                    borderColor: '#2563eb',
                    backgroundColor: 'rgba(37, 99, 235, 0.12)',
                    fill: true,
                    tension: 0.3
                  },
                  {
                    label: 'Expenses (₹)',
                    data: charts.dailyRevenue.map((d) => d.expenses),
                    borderColor: '#e11d48',
                    backgroundColor: 'rgba(225, 29, 72, 0.08)',
                    tension: 0.3
                  }
                ]
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h4 className="mb-3 text-sm font-bold text-slate-900">Monthly Revenue & Expenses Bar Chart</h4>
          <div className="h-64">
            <Bar
              options={CHART_OPTIONS}
              data={{
                labels: charts.monthlyRevenue.map((m) => m.month),
                datasets: [
                  {
                    label: 'Revenue (₹)',
                    data: charts.monthlyRevenue.map((m) => m.revenue),
                    backgroundColor: '#10b981'
                  },
                  {
                    label: 'Expenses (₹)',
                    data: charts.monthlyRevenue.map((m) => m.expenses),
                    backgroundColor: '#f43f5e'
                  }
                ]
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h4 className="mb-3 text-sm font-bold text-slate-900">Device-wise Revenue Pie Chart</h4>
          <div className="h-64">
            <Pie
              options={PIE_OPTIONS}
              data={{
                labels: charts.deviceRevenue.map((d) => d.deviceType),
                datasets: [
                  {
                    data: charts.deviceRevenue.map((d) => d.revenue),
                    backgroundColor: ['#4f46e5', '#0284c7', '#10b981']
                  }
                ]
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h4 className="mb-3 text-sm font-bold text-slate-900">Payment Method Distribution</h4>
          <div className="h-64">
            <Doughnut
              options={PIE_OPTIONS}
              data={{
                labels: charts.paymentDistribution.map((p) => p.method),
                datasets: [
                  {
                    data: charts.paymentDistribution.map((p) => p.amount),
                    backgroundColor: ['#10b981', '#2563eb', '#f59e0b']
                  }
                ]
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h4 className="mb-3 text-sm font-bold text-slate-900">Gaming Station Usage Chart (Hours)</h4>
          <div className="h-64">
            <Bar
              options={CHART_OPTIONS}
              data={{
                labels: charts.stationUsage.map((s) => s.stationName),
                datasets: [
                  {
                    label: 'Gaming Hours',
                    data: charts.stationUsage.map((s) => s.hours),
                    backgroundColor: '#0284c7'
                  }
                ]
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h4 className="mb-3 text-sm font-bold text-slate-900">Customer Growth Chart</h4>
          <div className="h-64">
            <Line
              options={CHART_OPTIONS}
              data={{
                labels: charts.customerGrowth.map((c) => c.date),
                datasets: [
                  {
                    label: 'Cumulative Customers',
                    data: charts.customerGrowth.map((c) => c.totalCustomers),
                    borderColor: '#7c3aed',
                    backgroundColor: 'rgba(124, 58, 237, 0.12)',
                    fill: true,
                    tension: 0.3
                  }
                ]
              }}
            />
          </div>
        </div>
      </div>

      {/* Device, Session, Payment Breakdowns */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Gaming Device & Station Analytics</h3>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            {devices.byDevice.map((d) => (
              <div key={d.deviceType} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="font-bold text-blue-700">{d.deviceType}</div>
                <div className="mt-1 text-base font-extrabold text-slate-900">{formatCurrency(d.revenue)}</div>
                <div className="text-[11px] text-slate-500">
                  {d.hours} hrs · {d.sessions} sessions
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 text-xs text-slate-500">
            Average Session Duration:{' '}
            <span className="font-bold text-slate-900">
              {formatDuration(devices.averageSessionDurationMinutes)}
            </span>
          </div>

          <div className="mt-3 max-h-56 overflow-y-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Station</th>
                  <th className="px-3 py-2 text-right">Sessions</th>
                  <th className="px-3 py-2 text-right">Hours</th>
                  <th className="px-3 py-2 text-right">Utilization</th>
                  <th className="px-3 py-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {devices.stationUsage.map((st) => (
                  <tr key={st.stationName}>
                    <td className="px-3 py-2 font-semibold text-slate-900">{st.stationName}</td>
                    <td className="px-3 py-2 text-right text-slate-600">{st.sessions}</td>
                    <td className="px-3 py-2 text-right text-slate-600">{st.hours}h</td>
                    <td className="px-3 py-2 text-right font-semibold text-blue-700">{st.utilizationPct}%</td>
                    <td className="px-3 py-2 text-right font-bold text-emerald-700">
                      {formatCurrency(st.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-bold text-slate-900">Session Analytics</h3>
            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <MiniStat label="Total" value={sessions.total} />
              <MiniStat label="Completed" value={sessions.completed} />
              <MiniStat label="Running Now" value={sessions.running} />
              <MiniStat label="Cancelled" value={sessions.cancelled} />
              <MiniStat label="Extended" value={sessions.extended} />
              <MiniStat label="Avg Ext/Session" value={sessions.averageExtensionsPerSession} />
              <MiniStat label="Popular Duration" value={formatDuration(sessions.mostPopularDurationMinutes)} />
              <MiniStat
                label="Peak Hour"
                value={
                  sessions.peakGamingHours.length
                    ? `${[...sessions.peakGamingHours].sort((a, b) => b.sessions - a.sessions)[0].hour}:00`
                    : '—'
                }
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-bold text-slate-900">Payment Analytics</h3>
            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <MiniStat label="Cash Collection" value={formatCurrency(payments.cashCollection)} />
              <MiniStat label="UPI Collection" value={formatCurrency(payments.upiCollection)} />
              <MiniStat label="Other Methods" value={formatCurrency(payments.otherCollection)} />
              <MiniStat label="Total Paid" value={formatCurrency(payments.totalPaidAmount)} />
              <MiniStat label="Pending Invoices" value={payments.pendingPaymentsCount} />
              <MiniStat label="Refunds" value={formatCurrency(payments.refunds)} />
            </div>
          </div>
        </div>
      </div>

      {/* Customer Analytics */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 text-sm font-bold text-slate-900">Customer Analytics</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <MiniStat label="Total Customers" value={customers.totalCustomers} />
          <MiniStat label="New Customers (Period)" value={customers.newCustomers} />
          <MiniStat label="Returning Customers" value={customers.returningCustomers} />
          <MiniStat label="Avg Customer Spending" value={formatCurrency(customers.averageCustomerSpending)} />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 text-xs font-bold text-slate-700">Most Frequent Customers</div>
            {customers.mostFrequentCustomers.length === 0 ? (
              <div className="text-xs text-slate-400">No data yet.</div>
            ) : (
              <div className="space-y-1.5 text-xs">
                {customers.mostFrequentCustomers.map((c) => (
                  <div key={c._id} className="flex justify-between">
                    <span className="text-slate-700">
                      {c.customerName} {c.customerCode ? `(${c.customerCode})` : ''}{' '}
                      {c.customerMobile ? `· ${c.customerMobile}` : ''}
                    </span>
                    <span className="font-bold text-blue-700">{c.visits} visits</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 text-xs font-bold text-slate-700">Highest Spending Customers</div>
            {customers.highestSpendingCustomers.length === 0 ? (
              <div className="text-xs text-slate-400">No data yet.</div>
            ) : (
              <div className="space-y-1.5 text-xs">
                {customers.highestSpendingCustomers.map((c) => (
                  <div key={c._id} className="flex justify-between">
                    <span className="text-slate-700">
                      {c.customerName} {c.customerCode ? `(${c.customerCode})` : ''}{' '}
                      {c.customerMobile ? `· ${c.customerMobile}` : ''}
                    </span>
                    <span className="font-bold text-emerald-700">{formatCurrency(c.totalSpent)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Monthly Financial Summary Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 text-sm font-bold text-slate-900">Monthly Financial Summary</h3>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Month</th>
                <th className="px-4 py-2.5 text-right">Invoices</th>
                <th className="px-4 py-2.5 text-right">Revenue</th>
                <th className="px-4 py-2.5 text-right">Expenses</th>
                <th className="px-4 py-2.5 text-right">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {financial.monthlySummary.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-4 text-center text-slate-400">
                    No monthly financial records yet.
                  </td>
                </tr>
              ) : (
                financial.monthlySummary.map((row) => (
                  <tr key={row.month}>
                    <td className="px-4 py-2.5 font-bold text-slate-900">{row.month}</td>
                    <td className="px-4 py-2.5 text-right text-slate-600">{row.invoices}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                      {formatCurrency(row.revenue)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-rose-600">
                      {formatCurrency(row.expenses)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-extrabold text-slate-900">
                      {formatCurrency(row.netProfit)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ label, value, accent = 'slate' }) {
  const colorMap = {
    slate: 'text-slate-900',
    emerald: 'text-emerald-600',
    blue: 'text-blue-600',
    rose: 'text-rose-600',
    amber: 'text-amber-600'
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`mt-1 text-xl font-extrabold ${colorMap[accent] || 'text-slate-900'}`}>{value}</div>
    </div>
  );
}

function MiniStat({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="mt-0.5 text-sm font-bold text-slate-900">{value}</div>
    </div>
  );
}
