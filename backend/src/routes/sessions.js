const express = require('express');
const crypto = require('crypto');
const Station = require('../models/Station');
const Session = require('../models/Session');
const SessionExtension = require('../models/SessionExtension');
const Invoice = require('../models/Invoice');
const Transaction = require('../models/Transaction');
const Setting = require('../models/Setting');
const { upsertCustomer } = require('../utils/customerHelper');
const {
  calculateDurationCharge,
  computeSessionTotals,
  derivePaymentStatus,
  generateInvoiceNumber
} = require('../utils/billing');
const { broadcast } = require('../utils/realtime');

const router = express.Router();

async function getSettings() {
  let settings = await Setting.findOne({ key: 'default' }).lean();
  if (!settings) {
    settings = (await Setting.create({ key: 'default' })).toObject();
  }
  return settings;
}

function buildExtensionComputation({ session, additionalMinutes, actionType, settings, now = new Date() }) {
  const mins = Number(additionalMinutes);
  if (!Number.isFinite(mins) || mins < 1 || mins > 1440) {
    const err = new Error('Additional duration must be between 1 and 1440 minutes');
    err.status = 400;
    throw err;
  }

  const isExpired = new Date(session.currentEndTime).getTime() <= now.getTime();
  const effectiveAction = actionType === 'reactivate' || isExpired ? (actionType || 'reactivate') : 'extend';

  const previousEndTime = new Date(session.currentEndTime);
  const baseEnd = effectiveAction === 'reactivate' && isExpired ? now : previousEndTime;
  const newEndTime = new Date(baseEnd.getTime() + mins * 60000);

  const additionalCharge = calculateDurationCharge(session.hourlyRate, mins, settings, true);
  const nextExtensionCharges = Math.round((session.extensionCharges + additionalCharge) * 100) / 100;

  const totals = computeSessionTotals({
    originalAmount: session.originalAmount,
    extensionCharges: nextExtensionCharges,
    discountAmount: session.discountAmount,
    taxRate: session.taxRate
  });

  return {
    mins,
    isExpired,
    effectiveAction,
    previousEndTime,
    reactivatedFrom: effectiveAction === 'reactivate' && isExpired ? now : null,
    newEndTime,
    additionalCharge,
    nextExtensionCharges,
    taxAmount: totals.taxAmount,
    previousTotalBill: session.totalBill,
    updatedTotalBill: totals.totalBill
  };
}

router.get('/', async (req, res, next) => {
  try {
    const { status = 'all', limit = 100 } = req.query;
    const filter = {};
    if (status !== 'all') filter.status = status;

    const sessions = await Session.find(filter)
      .sort({ startTime: -1 })
      .limit(Math.min(Number(limit) || 100, 500))
      .lean();

    res.json({ sessions });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const session = await Session.findById(req.params.id).lean();
    if (!session) return res.status(404).json({ error: 'Session not found' });

    const extensions = await SessionExtension.find({ sessionId: session._id })
      .sort({ extendedAt: 1 })
      .lean();

    const invoice = session.invoiceId
      ? await Invoice.findById(session.invoiceId).lean()
      : null;

    res.json({ session, extensions, invoice });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const {
      stationId,
      customerId,
      customerName,
      customerMobile = '',
      durationMinutes,
      discountAmount = 0,
      taxRate,
      advancePaid = 0,
      advanceMethod = 'Cash',
      staffName = 'Admin',
      notes = ''
    } = req.body;

    if (!stationId || !customerName || !String(customerName).trim() || !durationMinutes) {
      return res.status(400).json({
        error: 'stationId, customerName, and durationMinutes are required'
      });
    }

    const mins = Number(durationMinutes);
    if (!Number.isFinite(mins) || mins < 1) {
      return res.status(400).json({ error: 'durationMinutes must be at least 1' });
    }

    const station = await Station.findById(stationId);
    if (!station) return res.status(404).json({ error: 'Station not found' });
    if (station.status !== 'available' || station.activeSessionId) {
      return res.status(409).json({ error: `Station ${station.name} is currently ${station.status}` });
    }

    const cleanMobile = String(customerMobile || '').trim();
    const cleanName = String(customerName).trim();

    const { customer } = await upsertCustomer({
      customerId,
      name: cleanName,
      mobile: cleanMobile
    });

    const settings = await getSettings();
    const appliedTaxRate = taxRate !== undefined ? Number(taxRate) : Number(settings.defaultTaxRate || 0);
    const originalAmount = calculateDurationCharge(station.hourlyRate, mins, settings, false);
    const totals = computeSessionTotals({
      originalAmount,
      extensionCharges: 0,
      discountAmount: Number(discountAmount || 0),
      taxRate: appliedTaxRate
    });

    const startTime = new Date();
    const originalEndTime = new Date(startTime.getTime() + mins * 60000);

    const session = await Session.create({
      stationId: station._id,
      stationName: station.name,
      deviceType: station.deviceType,
      hourlyRate: station.hourlyRate,
      customerId: customer._id,
      customerCode: customer.customerCode || '',
      customerName: customer.name,
      customerMobile: customer.mobile || '',
      startTime,
      originalEndTime,
      currentEndTime: originalEndTime,
      originalMinutes: mins,
      extendedMinutes: 0,
      totalMinutes: mins,
      originalAmount,
      extensionCharges: 0,
      discountAmount: totals.discountAmount,
      taxRate: appliedTaxRate,
      taxAmount: totals.taxAmount,
      totalBill: totals.totalBill,
      advancePaid: Math.max(0, Number(advancePaid || 0)),
      advanceMethod,
      staffName: String(staffName || 'Admin'),
      notes
    });

    station.status = 'occupied';
    station.activeSessionId = session._id;
    await station.save();

    broadcast('session:started', { sessionId: session._id, stationId: station._id });
    res.status(201).json({ session });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/extend/preview', async (req, res, next) => {
  try {
    const { additionalMinutes, actionType } = req.body;
    const session = await Session.findById(req.params.id).lean();
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (session.status !== 'running') {
      return res.status(400).json({ error: 'Only running sessions can be extended' });
    }

    const settings = await getSettings();
    const calc = buildExtensionComputation({
      session,
      additionalMinutes,
      actionType,
      settings
    });

    res.json({
      preview: {
        sessionId: session._id,
        customerCode: session.customerCode || '',
        customerName: session.customerName,
        customerMobile: session.customerMobile || '',
        stationName: session.stationName,
        deviceType: session.deviceType,
        hourlyRate: session.hourlyRate,
        roundingRuleApplied: settings.roundingMode,
        isExpired: calc.isExpired,
        actionType: calc.effectiveAction,
        currentEndTime: calc.previousEndTime,
        additionalMinutes: calc.mins,
        additionalCharge: calc.additionalCharge,
        newEndTime: calc.newEndTime,
        previousTotalBill: calc.previousTotalBill,
        updatedTotalBill: calc.updatedTotalBill,
        whatsappConnected: Boolean(settings.whatsappConnected)
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/extend', async (req, res, next) => {
  try {
    const {
      additionalMinutes,
      idempotencyKey,
      staffName = 'Admin',
      actionType,
      whatsappNotified = false
    } = req.body;

    const effectiveKey = idempotencyKey ? String(idempotencyKey).trim() : crypto.randomUUID();

    // Prevent duplicate charges if the same extension request is submitted twice
    const existingExt = await SessionExtension.findOne({ idempotencyKey: effectiveKey }).lean();
    if (existingExt) {
      const currentSession = await Session.findById(req.params.id).lean();
      const extensions = await SessionExtension.find({ sessionId: req.params.id })
        .sort({ extendedAt: 1 })
        .lean();
      return res.json({
        duplicate: true,
        message: 'Extension already processed (duplicate submission prevented)',
        session: currentSession,
        extension: existingExt,
        extensions
      });
    }

    const session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (session.status !== 'running') {
      return res.status(400).json({ error: 'Only running sessions can be extended' });
    }

    const settings = await getSettings();
    const now = new Date();
    const calc = buildExtensionComputation({
      session,
      additionalMinutes,
      actionType,
      settings,
      now
    });

    let extension;
    try {
      extension = await SessionExtension.create({
        sessionId: session._id,
        idempotencyKey: effectiveKey,
        actionType: calc.effectiveAction,
        additionalMinutes: calc.mins,
        previousEndTime: calc.previousEndTime,
        newEndTime: calc.newEndTime,
        reactivatedFrom: calc.reactivatedFrom,
        hourlyRateApplied: session.hourlyRate,
        roundingRuleApplied: settings.roundingMode,
        calculatedCharge: calc.additionalCharge,
        previousTotalBill: calc.previousTotalBill,
        newTotalBill: calc.updatedTotalBill,
        extendedBy: String(staffName || 'Admin'),
        extendedAt: now,
        whatsappNotified: Boolean(whatsappNotified && settings.whatsappConnected)
      });
    } catch (dupErr) {
      if (dupErr.code === 11000) {
        const raced = await SessionExtension.findOne({ idempotencyKey: effectiveKey }).lean();
        const currentSession = await Session.findById(req.params.id).lean();
        const extensions = await SessionExtension.find({ sessionId: req.params.id })
          .sort({ extendedAt: 1 })
          .lean();
        return res.json({
          duplicate: true,
          message: 'Extension already processed (concurrent duplicate prevented)',
          session: currentSession,
          extension: raced,
          extensions
        });
      }
      throw dupErr;
    }

    // Never overwrite startTime or originalEndTime
    session.currentEndTime = calc.newEndTime;
    session.extendedMinutes += calc.mins;
    session.totalMinutes = session.originalMinutes + session.extendedMinutes;
    session.extensionCharges = calc.nextExtensionCharges;
    session.taxAmount = calc.taxAmount;
    session.totalBill = calc.updatedTotalBill;
    session.extensionCount += 1;
    await session.save();

    const extensions = await SessionExtension.find({ sessionId: session._id })
      .sort({ extendedAt: 1 })
      .lean();

    const formattedEnd = calc.newEndTime.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    });
    const whatsappMessage = `Hi ${session.customerName}, your gaming session at ${settings.cafeName} (${session.stationName}) has been extended by ${calc.mins} mins. New End Time: ${formattedEnd}. Additional Charge: ₹${calc.additionalCharge}. Updated Total Bill: ₹${calc.updatedTotalBill}.`;

    broadcast('session:extended', {
      sessionId: session._id,
      stationId: session.stationId,
      newEndTime: calc.newEndTime,
      totalBill: session.totalBill
    });

    res.json({
      duplicate: false,
      session,
      extension,
      extensions,
      whatsappMessage
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/end', async (req, res, next) => {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });

    if (session.status === 'completed' && session.invoiceId) {
      const existingInvoice = await Invoice.findById(session.invoiceId).lean();
      return res.json({ session, invoice: existingInvoice, alreadyEnded: true });
    }
    if (session.status === 'cancelled') {
      return res.status(400).json({ error: 'Cancelled session cannot be invoiced' });
    }

    const {
      amountPaid,
      paymentMethod = 'Cash',
      discountAmount,
      taxRate,
      staffName,
      notes = ''
    } = req.body;

    const finalDiscount =
      discountAmount !== undefined ? Number(discountAmount) : session.discountAmount;
    const finalTaxRate = taxRate !== undefined ? Number(taxRate) : session.taxRate;

    const totals = computeSessionTotals({
      originalAmount: session.originalAmount,
      extensionCharges: session.extensionCharges,
      discountAmount: finalDiscount,
      taxRate: finalTaxRate
    });

    const paidInput =
      amountPaid !== undefined && amountPaid !== null
        ? Math.max(0, Number(amountPaid))
        : Math.max(0, Number(session.advancePaid || 0));

    const payCalc = derivePaymentStatus({
      finalAmount: totals.totalBill,
      amountPaid: paidInput,
      refundedAmount: 0
    });

    const now = new Date();
    const extensions = await SessionExtension.find({ sessionId: session._id })
      .sort({ extendedAt: 1 })
      .lean();

    const invoiceNumber = await generateInvoiceNumber(now);
    const resolvedMethod = paidInput > 0 ? paymentMethod || 'Cash' : 'Pending';

    const invoice = await Invoice.create({
      invoiceNumber,
      sessionId: session._id,
      customerId: session.customerId,
      customerCode: session.customerCode || '',
      customerName: session.customerName,
      customerMobile: session.customerMobile || '',
      deviceType: session.deviceType,
      stationId: session.stationId,
      stationName: session.stationName,
      startTime: session.startTime,
      originalEndTime: session.originalEndTime,
      endTime: session.currentEndTime,
      originalMinutes: session.originalMinutes,
      extendedMinutes: session.extendedMinutes,
      totalMinutes: session.totalMinutes,
      hourlyRate: session.hourlyRate,
      originalAmount: session.originalAmount,
      extensionCharges: session.extensionCharges,
      discountAmount: totals.discountAmount,
      taxRate: finalTaxRate,
      taxAmount: totals.taxAmount,
      adjustmentTotal: 0,
      finalAmount: totals.totalBill,
      amountPaid: paidInput,
      pendingAmount: payCalc.pendingAmount,
      refundedAmount: 0,
      paymentMethod: resolvedMethod,
      paymentStatus: payCalc.paymentStatus,
      staffName: staffName || session.staffName || 'Admin',
      issuedAt: now,
      extensionsSnapshot: extensions.map((ext) => ({
        extensionId: ext._id,
        actionType: ext.actionType,
        additionalMinutes: ext.additionalMinutes,
        previousEndTime: ext.previousEndTime,
        newEndTime: ext.newEndTime,
        hourlyRateApplied: ext.hourlyRateApplied,
        calculatedCharge: ext.calculatedCharge,
        extendedBy: ext.extendedBy,
        extendedAt: ext.extendedAt
      })),
      notes: notes || session.notes || ''
    });

    if (extensions.length > 0) {
      await SessionExtension.updateMany(
        { sessionId: session._id },
        { $set: { invoiceId: invoice._id } }
      );
    }

    if (paidInput > 0) {
      await Transaction.create({
        invoiceId: invoice._id,
        invoiceNumber: invoice.invoiceNumber,
        sessionId: session._id,
        customerId: session.customerId,
        type: 'payment',
        amount: paidInput,
        paymentMethod: resolvedMethod === 'Pending' ? 'Cash' : resolvedMethod,
        reason: 'Session checkout payment',
        recordedBy: staffName || session.staffName || 'Admin',
        transactionDate: now
      });
    }

    session.discountAmount = totals.discountAmount;
    session.taxRate = finalTaxRate;
    session.taxAmount = totals.taxAmount;
    session.totalBill = totals.totalBill;
    session.actualEndTime = now;
    session.status = 'completed';
    session.invoiceId = invoice._id;
    await session.save();

    await Station.findByIdAndUpdate(session.stationId, {
      $set: { status: 'available', activeSessionId: null }
    });

    broadcast('session:ended', {
      sessionId: session._id,
      stationId: session.stationId,
      invoiceId: invoice._id,
      invoiceNumber: invoice.invoiceNumber
    });

    res.json({ session, invoice });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', async (req, res, next) => {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (session.status !== 'running') {
      return res.status(400).json({ error: 'Only running sessions can be cancelled' });
    }

    session.status = 'cancelled';
    session.actualEndTime = new Date();
    if (req.body.reason) {
      session.notes = [session.notes, `Cancelled: ${req.body.reason}`].filter(Boolean).join(' | ');
    }
    await session.save();

    await Station.findByIdAndUpdate(session.stationId, {
      $set: { status: 'available', activeSessionId: null }
    });

    broadcast('session:cancelled', { sessionId: session._id, stationId: session.stationId });
    res.json({ session });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
