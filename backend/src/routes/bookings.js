const express = require('express');
const Booking = require('../models/Booking');
const Station = require('../models/Station');
const Session = require('../models/Session');
const Setting = require('../models/Setting');
const { upsertCustomer } = require('../utils/customerHelper');
const { calculateDurationCharge, computeSessionTotals } = require('../utils/billing');
const { broadcast } = require('../utils/realtime');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { status = 'all' } = req.query;
    const filter = status === 'all' ? {} : { status };
    const bookings = await Booking.find(filter).sort({ status: 1, createdAt: -1 }).limit(100).lean();
    res.json({ bookings });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/seat', async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (booking.status !== 'pending') {
      return res.status(400).json({ error: `Booking is already ${booking.status}` });
    }

    const targetStationId = req.body.stationId || booking.stationId;
    const station = await Station.findById(targetStationId);
    if (!station) return res.status(404).json({ error: 'Station not found' });
    if (station.status !== 'available' || station.activeSessionId) {
      return res.status(409).json({ error: `Station ${station.name} is currently ${station.status}` });
    }

    const { customer } = await upsertCustomer({
      name: booking.customerName,
      mobile: booking.customerMobile
    });

    const settings = (await Setting.findOne({ key: 'default' }).lean()) || {};
    const taxRate = Number(settings.defaultTaxRate || 0);
    const originalAmount = calculateDurationCharge(station.hourlyRate, booking.durationMinutes, settings, false);
    const totals = computeSessionTotals({
      originalAmount,
      extensionCharges: 0,
      discountAmount: 0,
      taxRate
    });

    const startTime = new Date();
    const originalEndTime = new Date(startTime.getTime() + booking.durationMinutes * 60000);
    const staffName = req.user?.name || req.body.staffName || 'Admin';

    const session = await Session.create({
      stationId: station._id,
      stationName: station.name,
      deviceType: station.deviceType,
      hourlyRate: station.hourlyRate,
      customerId: customer._id,
      customerCode: customer.customerCode || '',
      customerName: booking.customerName,
      customerMobile: booking.customerMobile,
      startTime,
      originalEndTime,
      currentEndTime: originalEndTime,
      originalMinutes: booking.durationMinutes,
      extendedMinutes: 0,
      totalMinutes: booking.durationMinutes,
      originalAmount,
      extensionCharges: 0,
      discountAmount: 0,
      taxRate,
      taxAmount: totals.taxAmount,
      totalBill: totals.totalBill,
      staffName,
      notes: booking.notes ? `Booking ${booking.bookingCode}: ${booking.notes}` : `Booking ${booking.bookingCode}`
    });

    station.status = 'occupied';
    station.activeSessionId = session._id;
    await station.save();

    booking.status = 'seated';
    booking.sessionId = session._id;
    booking.handledBy = staffName;
    await booking.save();

    broadcast('session:started', { sessionId: session._id, stationId: station._id });
    broadcast('booking:updated', { bookingId: booking._id });

    res.json({ booking, session });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    booking.status = 'cancelled';
    booking.handledBy = req.user?.name || 'Admin';
    await booking.save();
    broadcast('booking:updated', { bookingId: booking._id });
    res.json({ booking });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
