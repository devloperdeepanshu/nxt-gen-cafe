const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Rent', 'Electricity', 'Internet', 'Maintenance', 'Salaries', 'Inventory', 'Marketing', 'Other'],
      default: 'Other',
      index: true
    },
    amount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['Cash', 'UPI', 'Card', 'Bank Transfer', 'Other'],
      default: 'Cash'
    },
    expenseDate: { type: Date, default: Date.now, index: true },
    notes: { type: String, default: '' },
    recordedBy: { type: String, default: 'Admin' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Expense', expenseSchema);
