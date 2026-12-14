const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
      required: true,
      index: true
    },
    invoiceNumber: { type: String, required: true, index: true },
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      required: true,
      index: true
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true
    },
    type: {
      type: String,
      enum: ['payment', 'refund', 'adjustment'],
      required: true,
      index: true
    },
    amount: { type: Number, required: true }, // Positive for payment, positive for refund amount, signed for adjustment
    paymentMethod: {
      type: String,
      enum: ['Cash', 'UPI', 'Card', 'Adjustment', 'Other'],
      default: 'Cash',
      index: true
    },
    reason: { type: String, default: '' },
    reference: { type: String, default: '' },
    recordedBy: { type: String, required: true, default: 'Admin' },
    transactionDate: { type: Date, default: Date.now, index: true }
  },
  { timestamps: true }
);

transactionSchema.index({ transactionDate: -1, type: 1, paymentMethod: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);
