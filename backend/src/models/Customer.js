const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    customerCode: { type: String, unique: true, sparse: true, trim: true },
    name: { type: String, required: true, trim: true, index: true },
    mobile: { type: String, default: '', trim: true, index: true },
    email: { type: String, default: '', trim: true },
    notes: { type: String, default: '' }
  },
  { timestamps: true }
);

customerSchema.index({ createdAt: 1 });

module.exports = mongoose.model('Customer', customerSchema);
