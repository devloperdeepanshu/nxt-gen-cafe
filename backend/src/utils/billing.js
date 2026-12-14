const Invoice = require('../models/Invoice');

function roundAmount(raw, roundingMode = 'exact') {
  switch (roundingMode) {
    case 'ceil_1':
      return Math.ceil(raw);
    case 'ceil_5':
      return Math.ceil(raw / 5) * 5;
    case 'ceil_10':
      return Math.ceil(raw / 10) * 10;
    case 'nearest_5':
      return Math.round(raw / 5) * 5;
    case 'nearest_10':
      return Math.round(raw / 10) * 10;
    case 'exact':
    default:
      return Math.round(raw * 100) / 100;
  }
}

function calculateDurationCharge(hourlyRate, minutes, settings = {}, isExtension = false) {
  const minMinutes = isExtension ? 0 : Number(settings.minimumMinutes || 0);
  const effectiveMinutes = Math.max(Number(minutes), minMinutes);
  const raw = (Number(hourlyRate) * effectiveMinutes) / 60;
  let amount = roundAmount(raw, settings.roundingMode || 'exact');
  if (!isExtension && Number(settings.minimumCharge || 0) > 0) {
    amount = Math.max(amount, Number(settings.minimumCharge));
  }
  return Math.round(amount * 100) / 100;
}

function computeSessionTotals({
  originalAmount = 0,
  extensionCharges = 0,
  discountAmount = 0,
  taxRate = 0,
  adjustmentTotal = 0
}) {
  const gross = Number(originalAmount) + Number(extensionCharges);
  const safeDiscount = Math.min(Math.max(0, Number(discountAmount)), gross);
  const taxable = Math.max(0, gross - safeDiscount);
  const taxAmount = Math.round(((taxable * Number(taxRate || 0)) / 100) * 100) / 100;
  const totalBill = Math.max(0, Math.round((taxable + taxAmount + Number(adjustmentTotal || 0)) * 100) / 100);
  return {
    gross,
    discountAmount: safeDiscount,
    taxAmount,
    totalBill
  };
}

function derivePaymentStatus({ finalAmount, amountPaid, refundedAmount = 0 }) {
  const netPaid = Math.max(0, Number(amountPaid) - Number(refundedAmount));
  const pendingAmount = Math.max(0, Math.round((Number(finalAmount) - netPaid) * 100) / 100);

  let paymentStatus = 'Pending';
  if (Number(refundedAmount) > 0 && netPaid === 0 && Number(amountPaid) > 0) {
    paymentStatus = 'Refunded';
  } else if (pendingAmount === 0 && Number(finalAmount) >= 0 && (netPaid > 0 || Number(finalAmount) === 0)) {
    paymentStatus = 'Paid';
  } else if (netPaid > 0 && pendingAmount > 0) {
    paymentStatus = 'Partial';
  }

  return {
    netPaid: Math.round(netPaid * 100) / 100,
    pendingAmount,
    paymentStatus
  };
}

async function generateInvoiceNumber(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const prefix = `INV-${y}${m}${d}-`;

  const last = await Invoice.findOne({ invoiceNumber: { $regex: `^${prefix}` } })
    .sort({ invoiceNumber: -1 })
    .select('invoiceNumber')
    .lean();

  let nextSeq = 1;
  if (last && last.invoiceNumber) {
    const parts = last.invoiceNumber.split('-');
    const parsed = parseInt(parts[2], 10);
    if (!Number.isNaN(parsed)) nextSeq = parsed + 1;
  }

  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

module.exports = {
  roundAmount,
  calculateDurationCharge,
  computeSessionTotals,
  derivePaymentStatus,
  generateInvoiceNumber
};
