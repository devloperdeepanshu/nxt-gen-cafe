const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    bookingCode: { type: String, required: true, unique: true },
    stationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Station', required: true, index: true },
    stationName: { type: String, required: true },
    deviceType: { type: String, enum: ['PS5', 'PC', 'Xbox'], required: true },
    hourlyRate: { type: Number, required: true },
    customerName: { type: String, required: true, trim: true },
    customerMobile: { type: String, required: true, trim: true, index: true },
    durationMinutes: { type: Number, required: true, min: 15 },
    estimatedAmount: { type: Number, required: true, min: 0 },
    preferredStartTime: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['pending', 'seated', 'cancelled'],
      default: 'pending',
      index: true
    },
    notes: { type: String, default: '' },
    handledBy: { type: String, default: '' },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Booking', bookingSchema);
