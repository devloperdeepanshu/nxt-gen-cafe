const mongoose = require('mongoose');

const extensionSnapshotSchema = new mongoose.Schema(
  {
    extensionId: { type: mongoose.Schema.Types.ObjectId, ref: 'SessionExtension' },
    actionType: String,
    additionalMinutes: Number,
    previousEndTime: Date,
    newEndTime: Date,
    hourlyRateApplied: Number,
    calculatedCharge: Number,
    extendedBy: String,
    extendedAt: Date
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true },
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      required: true,
      unique: true
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true
    },
    customerCode: { type: String, default: '', trim: true, index: true },
    customerName: { type: String, required: true, trim: true, index: true },
    customerMobile: { type: String, default: '', trim: true, index: true },
    deviceType: {
      type: String,
      required: true,
      enum: ['PS5', 'PC', 'Xbox'],
      index: true
    },
    stationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Station', required: true },
    stationName: { type: String, required: true, trim: true, index: true },

    startTime: { type: Date, required: true, index: true },
    originalEndTime: { type: Date, required: true },
    endTime: { type: Date, required: true, index: true },

    originalMinutes: { type: Number, required: true, min: 1 },
    extendedMinutes: { type: Number, default: 0, min: 0 },
    totalMinutes: { type: Number, required: true, min: 1 },
    hourlyRate: { type: Number, required: true, min: 0 },

    originalAmount: { type: Number, required: true, min: 0 },
    extensionCharges: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    taxRate: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    adjustmentTotal: { type: Number, default: 0 },
    finalAmount: { type: Number, required: true, min: 0 },

    amountPaid: { type: Number, default: 0, min: 0 },
    pendingAmount: { type: Number, default: 0, min: 0 },
    refundedAmount: { type: Number, default: 0, min: 0 },

    paymentMethod: {
      type: String,
      enum: ['Cash', 'UPI', 'Card', 'Split', 'Pending'],
      default: 'Pending',
      index: true
    },
    paymentStatus: {
      type: String,
      enum: ['Paid', 'Partial', 'Pending', 'Refunded'],
      default: 'Pending',
      index: true
    },
    staffName: { type: String, required: true, default: 'Admin' },
    issuedAt: { type: Date, default: Date.now, index: true },
    extensionsSnapshot: [extensionSnapshotSchema],
    notes: { type: String, default: '' }
  },
  { timestamps: true }
);

// Compound & text-friendly indexes for historical searches and analytics
invoiceSchema.index({ issuedAt: -1, paymentStatus: 1, paymentMethod: 1, deviceType: 1 });
invoiceSchema.index({ customerName: 1, customerMobile: 1, invoiceNumber: 1, stationName: 1 });

module.exports = mongoose.model('Invoice', invoiceSchema);
