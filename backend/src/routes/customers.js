const express = require('express');
const Customer = require('../models/Customer');
const Invoice = require('../models/Invoice');
const { upsertCustomer } = require('../utils/customerHelper');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { q } = req.query;
    const filter = {};
    if (q && q.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { mobile: regex }, { customerCode: regex }];
    }

    const customers = await Customer.find(filter).sort({ createdAt: -1 }).limit(200).lean();

    const invoiceStats = await Invoice.aggregate([
      {
        $group: {
          _id: '$customerId',
          visitCount: { $sum: 1 },
          totalSpent: { $sum: '$finalAmount' },
          lastVisit: { $max: '$issuedAt' }
        }
      }
    ]);

    const statMap = {};
    for (const row of invoiceStats) {
      statMap[String(row._id)] = row;
    }

    const result = customers.map((c) => {
      const st = statMap[String(c._id)] || { visitCount: 0, totalSpent: 0, lastVisit: null };
      return { ...c, ...st };
    });

    res.json({ customers: result });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, mobile, email, notes } = req.body;
    if (!name || !mobile) {
      return res.status(400).json({ error: 'Customer name and mobile number are required' });
    }
    const { customer, existing } = await upsertCustomer({ name, mobile, email, notes });
    res.status(existing ? 200 : 201).json({ customer, existing });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
