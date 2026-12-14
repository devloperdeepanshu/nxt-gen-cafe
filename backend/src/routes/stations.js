const express = require('express');
const Station = require('../models/Station');
const SessionExtension = require('../models/SessionExtension');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const stations = await Station.find().populate('activeSessionId').sort({ deviceType: 1, name: 1 }).lean();

    const activeIds = stations.filter((s) => s.activeSessionId).map((s) => s.activeSessionId._id);
    const extensions = activeIds.length
      ? await SessionExtension.find({ sessionId: { $in: activeIds } }).sort({ extendedAt: 1 }).lean()
      : [];

    const extMap = {};
    for (const ext of extensions) {
      const key = String(ext.sessionId);
      if (!extMap[key]) extMap[key] = [];
      extMap[key].push(ext);
    }

    const enriched = stations.map((s) => {
      if (s.activeSessionId) {
        s.activeSessionId.extensions = extMap[String(s.activeSessionId._id)] || [];
      }
      return s;
    });

    res.json({ stations: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, deviceType, hourlyRate, specs } = req.body;
    if (!name || !deviceType || hourlyRate === undefined) {
      return res.status(400).json({ error: 'Name, deviceType, and hourlyRate are required' });
    }
    const station = await Station.create({
      name: String(name).trim(),
      deviceType,
      hourlyRate: Number(hourlyRate),
      specs: specs || ''
    });
    res.status(201).json({ station });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'A station with that name already exists' });
    }
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { name, deviceType, hourlyRate, specs, status } = req.body;
    const station = await Station.findById(req.params.id);
    if (!station) return res.status(404).json({ error: 'Station not found' });

    if (name !== undefined) station.name = String(name).trim();
    if (deviceType !== undefined) station.deviceType = deviceType;
    if (hourlyRate !== undefined) station.hourlyRate = Number(hourlyRate);
    if (specs !== undefined) station.specs = specs;
    if (status !== undefined && station.status !== 'occupied') {
      station.status = status;
    }

    await station.save();
    res.json({ station });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
