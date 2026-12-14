const mongoose = require('mongoose');

const stationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    deviceType: {
      type: String,
      required: true,
      enum: ['PS5', 'PC', 'Xbox'],
      index: true
    },
    hourlyRate: { type: Number, required: true, min: 0 },
    specs: { type: String, default: '' },
    status: {
      type: String,
      enum: ['available', 'occupied', 'maintenance'],
      default: 'available',
      index: true
    },
    activeSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Station', stationSchema);
