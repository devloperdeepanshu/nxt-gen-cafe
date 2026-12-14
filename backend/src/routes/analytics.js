const express = require('express');
const Invoice = require('../models/Invoice');
const Session = require('../models/Session');
const Transaction = require('../models/Transaction');
const Customer = require('../models/Customer');
const Station = require('../models/Station');
const Expense = require('../models/Expense');
const { resolveDateRange, startOfDay, endOfDay } = require('../utils/dateRanges');

const router = express.Router();

function buildDateMatch(field, start, end) {
  if (!start && !end) return {};
  const cond = {};
  if (start) cond.$gte = start;
  if (end) cond.$lte = end;
  return { [field]: cond };
}

async function sumRevenue(start, end) {
  const match = buildDateMatch('issuedAt', start, end);
  const res = await Invoice.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: '$finalAmount' }, count: { $sum: 1 } } }
  ]);
  return res[0]?.total || 0;
}

router.get('/overview', async (req, res, next) => {
  try {
    const { preset = 'thisMonth', startDate, endDate } = req.query;
    const now = new Date();
    const { start: selStart, end: selEnd } = resolveDateRange(preset, startDate, endDate, now);

    // Fixed reference periods for Revenue Analytics
    const todayRange = resolveDateRange('today', null, null, now);
    const yesterdayRange = resolveDateRange('yesterday', null, null, now);
    const thisMonthRange = resolveDateRange('thisMonth', null, null, now);
    const prevMonthRange = resolveDateRange('prevMonth', null, null, now);

    // Week starts Monday 00:00
    const weekStart = startOfDay(now);
    const dayOfWeek = weekStart.getDay();
    const diffToMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    weekStart.setDate(weekStart.getDate() - diffToMon);
    const weekEnd = endOfDay(now);

    const [
      todayRev,
      yesterdayRev,
      weekRev,
      thisMonthRev,
      prevMonthRev
    ] = await Promise.all([
      sumRevenue(todayRange.start, todayRange.end),
      sumRevenue(yesterdayRange.start, yesterdayRange.end),
      sumRevenue(weekStart, weekEnd),
      sumRevenue(thisMonthRange.start, thisMonthRange.end),
      sumRevenue(prevMonthRange.start, prevMonthRange.end)
    ]);

    const invoiceMatch = buildDateMatch('issuedAt', selStart, selEnd);
    const sessionMatch = buildDateMatch('startTime', selStart, selEnd);
    const txnMatch = buildDateMatch('transactionDate', selStart, selEnd);
    const expenseMatch = buildDateMatch('expenseDate', selStart, selEnd);

    const [
      periodRevAgg,
      deviceAgg,
      stationAgg,
      allStations,
      sessionStatsAgg,
      popularDurationAgg,
      peakHoursAgg,
      txnAgg,
      outstandingAgg,
      expenseAgg,
      totalCustomersCount,
      newCustomersInPeriod,
      customerSpendAgg,
      dailyInvoiceAgg,
      dailyExpenseAgg,
      monthlyInvoiceAgg,
      monthlyExpenseAgg,
      customerGrowthAgg
    ] = await Promise.all([
      Invoice.aggregate([
        { $match: invoiceMatch },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$finalAmount' },
            invoiceCount: { $sum: 1 },
            uniqueCustomers: { $addToSet: '$customerId' },
            minDate: { $min: '$issuedAt' },
            maxDate: { $max: '$issuedAt' }
          }
        }
      ]),
      Invoice.aggregate([
        { $match: invoiceMatch },
        {
          $group: {
            _id: '$deviceType',
            revenue: { $sum: '$finalAmount' },
            totalMinutes: { $sum: '$totalMinutes' },
            sessions: { $sum: 1 }
          }
        }
      ]),
      Invoice.aggregate([
        { $match: invoiceMatch },
        {
          $group: {
            _id: '$stationName',
            deviceType: { $first: '$deviceType' },
            revenue: { $sum: '$finalAmount' },
            totalMinutes: { $sum: '$totalMinutes' },
            sessions: { $sum: 1 }
          }
        },
        { $sort: { sessions: -1, revenue: -1 } }
      ]),
      Station.find().sort({ deviceType: 1, name: 1 }).lean(),
      Session.aggregate([
        { $match: sessionMatch },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
            running: { $sum: { $cond: [{ $eq: ['$status', 'running'] }, 1, 0] } },
            cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
            extended: { $sum: { $cond: [{ $gt: ['$extensionCount', 0] }, 1, 0] } },
            totalExtensions: { $sum: '$extensionCount' },
            avgDurationMinutes: { $avg: '$totalMinutes' }
          }
        }
      ]),
      Session.aggregate([
        { $match: { ...sessionMatch, status: { $ne: 'cancelled' } } },
        { $group: { _id: '$originalMinutes', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 1 }
      ]),
      Session.aggregate([
        { $match: { ...sessionMatch, status: { $ne: 'cancelled' } } },
        { $group: { _id: { $hour: '$startTime' }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]),
      Transaction.aggregate([
        { $match: txnMatch },
        {
          $group: {
            _id: { type: '$type', method: '$paymentMethod' },
            total: { $sum: '$amount' },
            count: { $sum: 1 }
          }
        }
      ]),
      Invoice.aggregate([
        { $match: invoiceMatch },
        {
          $group: {
            _id: null,
            outstandingAmount: { $sum: '$pendingAmount' },
            pendingCount: { $sum: { $cond: [{ $gt: ['$pendingAmount', 0] }, 1, 0] } }
          }
        }
      ]),
      Expense.aggregate([
        { $match: expenseMatch },
        { $group: { _id: null, totalExpenses: { $sum: '$amount' }, count: { $sum: 1 } } }
      ]),
      Customer.countDocuments(),
      Customer.countDocuments(buildDateMatch('createdAt', selStart, selEnd)),
      Invoice.aggregate([
        { $match: invoiceMatch },
        {
          $group: {
            _id: '$customerId',
            customerCode: { $first: '$customerCode' },
            customerName: { $first: '$customerName' },
            customerMobile: { $first: '$customerMobile' },
            visits: { $sum: 1 },
            totalSpent: { $sum: '$finalAmount' }
          }
        }
      ]),
      Invoice.aggregate([
        { $match: invoiceMatch },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$issuedAt' } },
            revenue: { $sum: '$finalAmount' },
            invoices: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Expense.aggregate([
        { $match: expenseMatch },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$expenseDate' } },
            expenses: { $sum: '$amount' }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Invoice.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$issuedAt' } },
            revenue: { $sum: '$finalAmount' },
            invoices: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Expense.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$expenseDate' } },
            expenses: { $sum: '$amount' }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Customer.aggregate([
        { $match: buildDateMatch('createdAt', selStart, selEnd) },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            newCustomers: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ])
    ]);

    const periodRevRow = periodRevAgg[0] || {
      totalRevenue: 0,
      invoiceCount: 0,
      uniqueCustomers: [],
      minDate: null,
      maxDate: null
    };

    const effectiveStart = selStart || periodRevRow.minDate || now;
    const effectiveEnd = selEnd || periodRevRow.maxDate || now;
    const spanDays = Math.max(
      1,
      Math.ceil((new Date(effectiveEnd).getTime() - new Date(effectiveStart).getTime()) / 86400000)
    );
    const activeCustomersInPeriod = periodRevRow.uniqueCustomers ? periodRevRow.uniqueCustomers.length : 0;

    // Device map
    const deviceBase = {
      PS5: { deviceType: 'PS5', revenue: 0, hours: 0, sessions: 0 },
      PC: { deviceType: 'PC', revenue: 0, hours: 0, sessions: 0 },
      Xbox: { deviceType: 'Xbox', revenue: 0, hours: 0, sessions: 0 }
    };
    for (const d of deviceAgg) {
      if (deviceBase[d._id]) {
        deviceBase[d._id].revenue = Math.round(d.revenue * 100) / 100;
        deviceBase[d._id].hours = Math.round((d.totalMinutes / 60) * 100) / 100;
        deviceBase[d._id].sessions = d.sessions;
      }
    }

    // Station utilization (assuming 16 operating hours/day = 960 mins/day)
    const stationMap = {};
    for (const st of allStations) {
      stationMap[st.name] = {
        stationName: st.name,
        deviceType: st.deviceType,
        hourlyRate: st.hourlyRate,
        revenue: 0,
        hours: 0,
        sessions: 0,
        utilizationPct: 0
      };
    }
    const availableMinutesPerStation = spanDays * 16 * 60;
    for (const s of stationAgg) {
      if (!stationMap[s._id]) {
        stationMap[s._id] = {
          stationName: s._id,
          deviceType: s.deviceType,
          hourlyRate: 0,
          revenue: 0,
          hours: 0,
          sessions: 0,
          utilizationPct: 0
        };
      }
      stationMap[s._id].revenue = Math.round(s.revenue * 100) / 100;
      stationMap[s._id].hours = Math.round((s.totalMinutes / 60) * 100) / 100;
      stationMap[s._id].sessions = s.sessions;
      stationMap[s._id].utilizationPct = Math.min(
        100,
        Math.round((s.totalMinutes / availableMinutesPerStation) * 1000) / 10
      );
    }
    const stationUsage = Object.values(stationMap).sort((a, b) => b.sessions - a.sessions || b.revenue - a.revenue);

    // Sessions stats
    const sRow = sessionStatsAgg[0] || {
      total: 0,
      completed: 0,
      running: 0,
      cancelled: 0,
      extended: 0,
      totalExtensions: 0,
      avgDurationMinutes: 0
    };
    const runningNow = await Session.countDocuments({ status: 'running' });

    // Payments
    let cashCollection = 0;
    let upiCollection = 0;
    let otherCollection = 0;
    let totalRefunds = 0;
    for (const row of txnAgg) {
      if (row._id.type === 'payment') {
        if (row._id.method === 'Cash') cashCollection += row.total;
        else if (row._id.method === 'UPI') upiCollection += row.total;
        else otherCollection += row.total;
      } else if (row._id.type === 'refund') {
        totalRefunds += row.total;
      }
    }
    const totalPaidAmount = Math.round((cashCollection + upiCollection + otherCollection) * 100) / 100;
    const outRow = outstandingAgg[0] || { outstandingAmount: 0, pendingCount: 0 };

    // Customers returning vs new
    let returningCustomers = 0;
    if (customerSpendAgg.length > 0) {
      const ids = customerSpendAgg.map((c) => c._id);
      const priorFilter = selStart
        ? { customerId: { $in: ids }, issuedAt: { $lt: selStart } }
        : { customerId: { $in: ids } };

      const priorCounts = await Invoice.aggregate([
        { $match: priorFilter },
        { $group: { _id: '$customerId', count: { $sum: 1 } } }
      ]);
      const priorMap = new Set(
        priorCounts
          .filter((p) => (selStart ? p.count >= 1 : p.count > 1))
          .map((p) => String(p._id))
      );
      for (const c of customerSpendAgg) {
        if (c.visits > 1 || priorMap.has(String(c._id))) returningCustomers += 1;
      }
    }

    const mostFrequentCustomers = [...customerSpendAgg]
      .sort((a, b) => b.visits - a.visits || b.totalSpent - a.totalSpent)
      .slice(0, 5);
    const highestSpendingCustomers = [...customerSpendAgg]
      .sort((a, b) => b.totalSpent - a.totalSpent)
      .slice(0, 5);

    const totalExpenses = Math.round((expenseAgg[0]?.totalExpenses || 0) * 100) / 100;
    const totalRevenuePeriod = Math.round(periodRevRow.totalRevenue * 100) / 100;
    const estimatedNetProfit = Math.round((totalRevenuePeriod - totalExpenses) * 100) / 100;

    // Daily financial merge
    const dailyMap = {};
    for (const d of dailyInvoiceAgg) {
      dailyMap[d._id] = { date: d._id, revenue: d.revenue, invoices: d.invoices, expenses: 0, netProfit: d.revenue };
    }
    for (const e of dailyExpenseAgg) {
      if (!dailyMap[e._id]) {
        dailyMap[e._id] = { date: e._id, revenue: 0, invoices: 0, expenses: e.expenses, netProfit: -e.expenses };
      } else {
        dailyMap[e._id].expenses = e.expenses;
        dailyMap[e._id].netProfit = Math.round((dailyMap[e._id].revenue - e.expenses) * 100) / 100;
      }
    }
    const dailySummary = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));

    // Monthly financial merge
    const monthlyMap = {};
    for (const m of monthlyInvoiceAgg) {
      monthlyMap[m._id] = { month: m._id, revenue: m.revenue, invoices: m.invoices, expenses: 0, netProfit: m.revenue };
    }
    for (const e of monthlyExpenseAgg) {
      if (!monthlyMap[e._id]) {
        monthlyMap[e._id] = { month: e._id, revenue: 0, invoices: 0, expenses: e.expenses, netProfit: -e.expenses };
      } else {
        monthlyMap[e._id].expenses = e.expenses;
        monthlyMap[e._id].netProfit = Math.round((monthlyMap[e._id].revenue - e.expenses) * 100) / 100;
      }
    }
    const monthlySummary = Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month));

    // Cumulative customer growth
    let cumulative = 0;
    const customerGrowth = customerGrowthAgg.map((row) => {
      cumulative += row.newCustomers;
      return { date: row._id, newCustomers: row.newCustomers, totalCustomers: cumulative };
    });

    res.json({
      period: { preset, start: selStart, end: selEnd, spanDays },
      revenue: {
        today: Math.round(todayRev * 100) / 100,
        yesterday: Math.round(yesterdayRev * 100) / 100,
        thisWeek: Math.round(weekRev * 100) / 100,
        thisMonth: Math.round(thisMonthRev * 100) / 100,
        previousMonth: Math.round(prevMonthRev * 100) / 100,
        selectedPeriod: totalRevenuePeriod,
        averageDailyRevenue: Math.round((totalRevenuePeriod / spanDays) * 100) / 100,
        averageRevenuePerCustomer:
          activeCustomersInPeriod > 0
            ? Math.round((totalRevenuePeriod / activeCustomersInPeriod) * 100) / 100
            : 0
      },
      devices: {
        ps5Revenue: deviceBase.PS5.revenue,
        pcRevenue: deviceBase.PC.revenue,
        xboxRevenue: deviceBase.Xbox.revenue,
        byDevice: Object.values(deviceBase),
        stationUsage,
        mostFrequentStations: stationUsage.slice(0, 5),
        averageSessionDurationMinutes: Math.round((sRow.avgDurationMinutes || 0) * 10) / 10
      },
      sessions: {
        total: sRow.total,
        completed: sRow.completed,
        running: runningNow,
        cancelled: sRow.cancelled,
        extended: sRow.extended,
        averageExtensionsPerSession:
          sRow.total > 0 ? Math.round((sRow.totalExtensions / sRow.total) * 100) / 100 : 0,
        mostPopularDurationMinutes: popularDurationAgg[0]?._id || 0,
        peakGamingHours: peakHoursAgg.map((h) => ({ hour: h._id, sessions: h.count }))
      },
      payments: {
        cashCollection: Math.round(cashCollection * 100) / 100,
        upiCollection: Math.round(upiCollection * 100) / 100,
        otherCollection: Math.round(otherCollection * 100) / 100,
        totalPaidAmount,
        pendingPaymentsCount: outRow.pendingCount,
        refunds: Math.round(totalRefunds * 100) / 100,
        outstandingAmount: Math.round(outRow.outstandingAmount * 100) / 100
      },
      customers: {
        totalCustomers: totalCustomersCount,
        newCustomers: newCustomersInPeriod,
        returningCustomers,
        mostFrequentCustomers,
        highestSpendingCustomers,
        averageCustomerSpending:
          activeCustomersInPeriod > 0
            ? Math.round((totalRevenuePeriod / activeCustomersInPeriod) * 100) / 100
            : 0
      },
      financial: {
        totalRevenue: totalRevenuePeriod,
        totalExpenses,
        estimatedNetProfit,
        outstandingPayments: Math.round(outRow.outstandingAmount * 100) / 100,
        dailySummary,
        monthlySummary
      },
      charts: {
        dailyRevenue: dailySummary,
        monthlyRevenue: monthlySummary,
        deviceRevenue: Object.values(deviceBase),
        paymentDistribution: [
          { method: 'Cash', amount: Math.round(cashCollection * 100) / 100 },
          { method: 'UPI', amount: Math.round(upiCollection * 100) / 100 },
          { method: 'Card/Other', amount: Math.round(otherCollection * 100) / 100 }
        ],
        stationUsage,
        customerGrowth
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
