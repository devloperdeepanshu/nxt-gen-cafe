const express = require('express');
const Setting = require('../models/Setting');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    let settings = await Setting.findOne({ key: 'default' });
    if (!settings) {
      settings = await Setting.create({ key: 'default' });
    }
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const allowed = [
      'cafeName',
      'cafeAddress',
      'cafePhone',
      'roundingMode',
      'minimumMinutes',
      'minimumCharge',
      'defaultTaxRate',
      'whatsappConnected',
      'whatsappBusinessNumber',
      'staffMembers'
    ];

    let settings = await Setting.findOne({ key: 'default' });
    if (!settings) {
      settings = new Setting({ key: 'default' });
    }

    for (const field of allowed) {
      if (req.body[field] !== undefined) {
        settings[field] = req.body[field];
      }
    }

    await settings.save();
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
