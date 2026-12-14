const mongoose = require('mongoose');

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    cafeName: { type: String, default: 'NXT GEN GAMING CAFÉ' },
    cafeAddress: { type: String, default: 'Level 2, Cyber Hub Arena' },
    cafePhone: { type: String, default: '+91 98765 43210' },
    roundingMode: {
      type: String,
      enum: ['exact', 'ceil_1', 'ceil_5', 'ceil_10', 'nearest_5', 'nearest_10'],
      default: 'exact'
    },
    minimumMinutes: { type: Number, default: 0, min: 0 },
    minimumCharge: { type: Number, default: 0, min: 0 },
    defaultTaxRate: { type: Number, default: 0, min: 0, max: 50 },
    whatsappConnected: { type: Boolean, default: false },
    whatsappBusinessNumber: { type: String, default: '' },
    staffMembers: {
      type: [String],
      default: ['Admin', 'Rahul (Staff)', 'Priya (Staff)', 'Vikram (Manager)']
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Setting', settingSchema);
