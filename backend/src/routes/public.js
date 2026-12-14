const express = require('express');
const Station = require('../models/Station');
const Booking = require('../models/Booking');
const Setting = require('../models/Setting');
const { calculateDurationCharge } = require('../utils/billing');
const { broadcast } = require('../utils/realtime');

const router = express.Router();

router.get('/stations', async (_req, res, next) => {
  try {
    const [stations, settings] = await Promise.all([
      Station.find({ status: { $ne: 'maintenance' } })
        .select('name deviceType hourlyRate specs status')
        .sort({ deviceType: 1, name: 1 })
        .lean(),
      Setting.findOne({ key: 'default' }).select('cafeName cafeAddress cafePhone roundingMode').lean()
    ]);

    res.json({ stations, cafe: settings || { cafeName: 'NXT GEN GAMING CAFÉ' } });
  } catch (err) {
    next(err);
  }
});

router.post('/bookings', async (req, res, next) => {
  try {
    const { stationId, customerName, customerMobile, durationMinutes, preferredStartTime, notes = '' } =
      req.body;

    if (!stationId || !customerName || !customerMobile || !durationMinutes) {
      return res.status(400).json({
        error: 'Station, customer name, mobile number, and duration are required'
      });
    }

    const mins = Number(durationMinutes);
    if (!Number.isFinite(mins) || mins < 15 || mins > 720) {
      return res.status(400).json({ error: 'Duration must be between 15 and 720 minutes' });
    }

    const station = await Station.findById(stationId).lean();
    if (!station) return res.status(404).json({ error: 'Selected station not found' });

    const settings = (await Setting.findOne({ key: 'default' }).lean()) || {};
    const estimatedAmount = calculateDurationCharge(station.hourlyRate, mins, settings, false);
    const code = `BK-${String(Date.now()).slice(-6)}`;

    const booking = await Booking.create({
      bookingCode: code,
      stationId: station._id,
      stationName: station.name,
      deviceType: station.deviceType,
      hourlyRate: station.hourlyRate,
      customerName: String(customerName).trim(),
      customerMobile: String(customerMobile).trim(),
      durationMinutes: mins,
      estimatedAmount,
      preferredStartTime: preferredStartTime ? new Date(preferredStartTime) : new Date(),
      notes: String(notes || '').trim()
    });

    broadcast('booking:created', { bookingId: booking._id, bookingCode: booking.bookingCode });
    res.status(201).json({ booking });
  } catch (err) {
    next(err);
  }
});

router.get('/bookings/lookup', async (req, res, next) => {
  try {
    const mobile = String(req.query.mobile || '').trim();
    if (!mobile) return res.status(400).json({ error: 'Mobile number is required' });
    const bookings = await Booking.find({ customerMobile: mobile })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();
    res.json({ bookings });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
