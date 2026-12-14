const mongoose = require('mongoose');

const sessionExtensionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      required: true,
      index: true
    },
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
      default: null,
      index: true
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true
    },
    actionType: {
      type: String,
      enum: ['extend', 'reactivate'],
      default: 'extend'
    },
    additionalMinutes: { type: Number, required: true, min: 1 },
    previousEndTime: { type: Date, required: true },
    newEndTime: { type: Date, required: true },
    reactivatedFrom: { type: Date, default: null },
    hourlyRateApplied: { type: Number, required: true, min: 0 },
    roundingRuleApplied: { type: String, default: 'exact' },
    calculatedCharge: { type: Number, required: true, min: 0 },
    previousTotalBill: { type: Number, required: true, min: 0 },
    newTotalBill: { type: Number, required: true, min: 0 },
    extendedBy: { type: String, required: true, default: 'Admin' },
    extendedAt: { type: Date, default: Date.now, index: true },
    whatsappNotified: { type: Boolean, default: false }
  },
  { timestamps: true }
);

sessionExtensionSchema.index({ sessionId: 1, extendedAt: 1 });

module.exports = mongoose.model('SessionExtension', sessionExtensionSchema);
