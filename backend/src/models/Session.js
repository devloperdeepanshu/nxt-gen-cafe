const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    stationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Station',
      required: true,
      index: true
    },
    stationName: { type: String, required: true, trim: true, index: true },
    deviceType: {
      type: String,
      required: true,
      enum: ['PS5', 'PC', 'Xbox'],
      index: true
    },
    hourlyRate: { type: Number, required: true, min: 0 },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true
    },
    customerCode: { type: String, default: '', trim: true, index: true },
    customerName: { type: String, required: true, trim: true, index: true },
    customerMobile: { type: String, default: '', trim: true, index: true },

    // Immutable original timings
    startTime: { type: Date, required: true, index: true },
    originalEndTime: { type: Date, required: true },

    // Mutable end time updated on extensions/reactivations
    currentEndTime: { type: Date, required: true, index: true },
    actualEndTime: { type: Date, default: null },

    originalMinutes: { type: Number, required: true, min: 1 },
    extendedMinutes: { type: Number, default: 0, min: 0 },
    totalMinutes: { type: Number, required: true, min: 1 },

    originalAmount: { type: Number, required: true, min: 0 },
    extensionCharges: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    taxRate: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalBill: { type: Number, required: true, min: 0 },

    advancePaid: { type: Number, default: 0, min: 0 },
    advanceMethod: { type: String, default: 'Cash' },

    extensionCount: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['running', 'completed', 'cancelled'],
      default: 'running',
      index: true
    },
    staffName: { type: String, required: true, default: 'Admin' },
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
      default: null
    },
    notes: { type: String, default: '' }
  },
  { timestamps: true }
);

sessionSchema.index({ status: 1, startTime: -1 });
sessionSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Session', sessionSchema);
