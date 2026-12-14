const express = require('express');
const Invoice = require('../models/Invoice');
const SessionExtension = require('../models/SessionExtension');
const Transaction = require('../models/Transaction');
const Customer = require('../models/Customer');
const Session = require('../models/Session');
const Setting = require('../models/Setting');
const { computeSessionTotals, derivePaymentStatus } = require('../utils/billing');
const { resolveDateRange } = require('../utils/dateRanges');
const { broadcast } = require('../utils/realtime');

const router = express.Router();

function buildInvoiceFilter(query) {
  const {
    q,
    preset = 'all',
    startDate,
    endDate,
    paymentMethod,
    paymentStatus,
    deviceType
  } = query;

  const filter = {};

  if (q && q.trim()) {
    const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [
      { customerName: regex },
      { customerMobile: regex },
      { customerCode: regex },
      { invoiceNumber: regex },
      { stationName: regex }
    ];
  }

  const { start, end } = resolveDateRange(preset, startDate, endDate);
  if (start || end) {
    filter.issuedAt = {};
    if (start) filter.issuedAt.$gte = start;
    if (end) filter.issuedAt.$lte = end;
  }

  if (paymentMethod && paymentMethod !== 'All') {
    filter.paymentMethod = paymentMethod;
  }
  if (paymentStatus && paymentStatus !== 'All') {
    filter.paymentStatus = paymentStatus;
  }
  if (deviceType && deviceType !== 'All') {
    filter.deviceType = deviceType;
  }

  return filter;
}

router.get('/', async (req, res, next) => {
  try {
    const filter = buildInvoiceFilter(req.query);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50));

    const [invoices, totalCount, aggSummary] = await Promise.all([
      Invoice.find(filter)
        .sort({ issuedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Invoice.countDocuments(filter),
      Invoice.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            totalBilled: { $sum: '$finalAmount' },
            totalPaid: { $sum: '$amountPaid' },
            totalPending: { $sum: '$pendingAmount' },
            totalRefunded: { $sum: '$refundedAmount' },
            totalOriginal: { $sum: '$originalAmount' },
            totalExtensionCharges: { $sum: '$extensionCharges' }
          }
        }
      ])
    ]);

    res.json({
      invoices,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit))
      },
      summary: aggSummary[0] || {
        totalBilled: 0,
        totalPaid: 0,
        totalPending: 0,
        totalRefunded: 0,
        totalOriginal: 0,
        totalExtensionCharges: 0
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/export', async (req, res, next) => {
  try {
    const filter = buildInvoiceFilter(req.query);
    const invoices = await Invoice.find(filter).sort({ issuedAt: -1 }).lean();

    if (req.query.format === 'json') {
      return res.json({ invoices });
    }

    const headers = [
      'Invoice Number',
      'Customer Name',
      'Mobile Number',
      'Gaming Device',
      'Station Name',
      'Start Time',
      'End Time',
      'Original Duration (min)',
      'Extended Duration (min)',
      'Total Duration (min)',
      'Original Amount',
      'Extension Charges',
      'Discounts',
      'Taxes',
      'Adjustments',
      'Final Bill Amount',
      'Amount Paid',
      'Pending Amount',
      'Refunded Amount',
      'Payment Method',
      'Payment Status',
      'Staff Member',
      'Transaction Date'
    ];

    const escapeCsv = (val) => {
      const str = val === null || val === undefined ? '' : String(val);
      if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
      return str;
    };

    const rows = invoices.map((inv) => [
      inv.invoiceNumber,
      inv.customerName,
      inv.customerMobile,
      inv.deviceType,
      inv.stationName,
      new Date(inv.startTime).toISOString(),
      new Date(inv.endTime).toISOString(),
      inv.originalMinutes,
      inv.extendedMinutes,
      inv.totalMinutes,
      inv.originalAmount,
      inv.extensionCharges,
      inv.discountAmount,
      inv.taxAmount,
      inv.adjustmentTotal || 0,
      inv.finalAmount,
      inv.amountPaid,
      inv.pendingAmount,
      inv.refundedAmount || 0,
      inv.paymentMethod,
      inv.paymentStatus,
      inv.staffName,
      new Date(inv.issuedAt).toISOString()
    ]);

    const csv = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="billing-history-${Date.now()}.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id).lean();
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

    const [customer, session, extensions, transactions, settings] = await Promise.all([
      Customer.findById(invoice.customerId).lean(),
      Session.findById(invoice.sessionId).lean(),
      SessionExtension.find({ sessionId: invoice.sessionId }).sort({ extendedAt: 1 }).lean(),
      Transaction.find({ invoiceId: invoice._id }).sort({ transactionDate: 1 }).lean(),
      Setting.findOne({ key: 'default' }).lean()
    ]);

    res.json({
      invoice,
      customer,
      session,
      extensions: extensions.length ? extensions : invoice.extensionsSnapshot || [],
      transactions,
      cafeSettings: settings
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/payments', async (req, res, next) => {
  try {
    const { amount, paymentMethod = 'Cash', reference = '', reason = 'Additional payment', staffName = 'Admin' } =
      req.body;
    const payAmount = Number(amount);
    if (!Number.isFinite(payAmount) || payAmount <= 0) {
      return res.status(400).json({ error: 'Payment amount must be greater than 0' });
    }

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

    if (payAmount > invoice.pendingAmount + 0.01) {
      return res.status(400).json({
        error: `Payment exceeds pending balance (₹${invoice.pendingAmount})`
      });
    }

    const now = new Date();
    const txn = await Transaction.create({
      invoiceId: invoice._id,
      invoiceNumber: invoice.invoiceNumber,
      sessionId: invoice.sessionId,
      customerId: invoice.customerId,
      type: 'payment',
      amount: Math.round(payAmount * 100) / 100,
      paymentMethod,
      reason,
      reference,
      recordedBy: staffName || 'Admin',
      transactionDate: now
    });

    const newAmountPaid = Math.round((invoice.amountPaid + payAmount) * 100) / 100;
    const payCalc = derivePaymentStatus({
      finalAmount: invoice.finalAmount,
      amountPaid: newAmountPaid,
      refundedAmount: invoice.refundedAmount
    });

    // If previous payments used a different method, mark Split
    const priorMethods = await Transaction.distinct('paymentMethod', {
      invoiceId: invoice._id,
      type: 'payment'
    });
    const resolvedMethod =
      priorMethods.length > 1 ? 'Split' : priorMethods[0] || paymentMethod;

    invoice.amountPaid = newAmountPaid;
    invoice.pendingAmount = payCalc.pendingAmount;
    invoice.paymentStatus = payCalc.paymentStatus;
    invoice.paymentMethod = resolvedMethod;
    await invoice.save();

    const transactions = await Transaction.find({ invoiceId: invoice._id })
      .sort({ transactionDate: 1 })
      .lean();

    broadcast('invoice:updated', { invoiceId: invoice._id });
    res.status(201).json({ invoice, transaction: txn, transactions });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/adjustments', async (req, res, next) => {
  try {
    const {
      type = 'adjustment',
      amount,
      paymentMethod = 'Cash',
      reason,
      reference = '',
      staffName = 'Admin'
    } = req.body;

    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ error: 'Reason is required for refunds and adjustments' });
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount === 0) {
      return res.status(400).json({ error: 'Non-zero adjustment or refund amount is required' });
    }

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

    const now = new Date();

    if (type === 'refund') {
      const refundVal = Math.abs(numericAmount);
      const maxRefundable = Math.max(0, invoice.amountPaid - invoice.refundedAmount);
      if (refundVal > maxRefundable + 0.01) {
        return res.status(400).json({
          error: `Refund amount exceeds net paid amount (₹${maxRefundable})`
        });
      }

      const txn = await Transaction.create({
        invoiceId: invoice._id,
        invoiceNumber: invoice.invoiceNumber,
        sessionId: invoice.sessionId,
        customerId: invoice.customerId,
        type: 'refund',
        amount: Math.round(refundVal * 100) / 100,
        paymentMethod,
        reason: String(reason).trim(),
        reference,
        recordedBy: staffName || 'Admin',
        transactionDate: now
      });

      invoice.refundedAmount = Math.round((invoice.refundedAmount + refundVal) * 100) / 100;
      const payCalc = derivePaymentStatus({
        finalAmount: invoice.finalAmount,
        amountPaid: invoice.amountPaid,
        refundedAmount: invoice.refundedAmount
      });
      invoice.pendingAmount = payCalc.pendingAmount;
      invoice.paymentStatus = payCalc.paymentStatus;
      await invoice.save();

      const transactions = await Transaction.find({ invoiceId: invoice._id })
        .sort({ transactionDate: 1 })
        .lean();

      broadcast('invoice:updated', { invoiceId: invoice._id });
      return res.status(201).json({ invoice, transaction: txn, transactions });
    }

    // Billing adjustment (positive or negative correction, never overwriting originalAmount/extensionCharges)
    const txn = await Transaction.create({
      invoiceId: invoice._id,
      invoiceNumber: invoice.invoiceNumber,
      sessionId: invoice.sessionId,
      customerId: invoice.customerId,
      type: 'adjustment',
      amount: Math.round(numericAmount * 100) / 100,
      paymentMethod: 'Adjustment',
      reason: String(reason).trim(),
      reference,
      recordedBy: staffName || 'Admin',
      transactionDate: now
    });

    const nextAdjustmentTotal = Math.round(((invoice.adjustmentTotal || 0) + numericAmount) * 100) / 100;
    const totals = computeSessionTotals({
      originalAmount: invoice.originalAmount,
      extensionCharges: invoice.extensionCharges,
      discountAmount: invoice.discountAmount,
      taxRate: invoice.taxRate,
      adjustmentTotal: nextAdjustmentTotal
    });

    const payCalc = derivePaymentStatus({
      finalAmount: totals.totalBill,
      amountPaid: invoice.amountPaid,
      refundedAmount: invoice.refundedAmount
    });

    invoice.adjustmentTotal = nextAdjustmentTotal;
    invoice.finalAmount = totals.totalBill;
    invoice.pendingAmount = payCalc.pendingAmount;
    invoice.paymentStatus = payCalc.paymentStatus;
    await invoice.save();

    const transactions = await Transaction.find({ invoiceId: invoice._id })
      .sort({ transactionDate: 1 })
      .lean();

    broadcast('invoice:updated', { invoiceId: invoice._id });
    res.status(201).json({ invoice, transaction: txn, transactions });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
