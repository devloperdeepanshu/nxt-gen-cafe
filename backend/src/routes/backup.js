const express = require('express');
const Station = require('../models/Station');
const Customer = require('../models/Customer');
const Session = require('../models/Session');
const SessionExtension = require('../models/SessionExtension');
const Invoice = require('../models/Invoice');
const Transaction = require('../models/Transaction');
const Expense = require('../models/Expense');
const Setting = require('../models/Setting');
const { ensureSeedData } = require('../utils/seed');
const { broadcast } = require('../utils/realtime');

const router = express.Router();

router.get('/export', async (_req, res, next) => {
  try {
    const [
      stations,
      customers,
      sessions,
      sessionExtensions,
      invoices,
      transactions,
      expenses,
      settings
    ] = await Promise.all([
      Station.find().lean(),
      Customer.find().lean(),
      Session.find().lean(),
      SessionExtension.find().lean(),
      Invoice.find().lean(),
      Transaction.find().lean(),
      Expense.find().lean(),
      Setting.find().lean()
    ]);

    const backup = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      counts: {
        stations: stations.length,
        customers: customers.length,
        sessions: sessions.length,
        sessionExtensions: sessionExtensions.length,
        invoices: invoices.length,
        transactions: transactions.length,
        expenses: expenses.length,
        settings: settings.length
      },
      data: {
        stations,
        customers,
        sessions,
        sessionExtensions,
        invoices,
        transactions,
        expenses,
        settings
      }
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="nxtgencafe-backup-${Date.now()}.json"`);
    res.send(JSON.stringify(backup, null, 2));
  } catch (err) {
    next(err);
  }
});

router.post('/restore', async (req, res, next) => {
  try {
    const { backup, mode = 'replace' } = req.body;
    if (!backup || !backup.data) {
      return res.status(400).json({ error: 'Invalid backup payload: missing backup.data' });
    }

    const {
      stations = [],
      customers = [],
      sessions = [],
      sessionExtensions = [],
      invoices = [],
      transactions = [],
      expenses = [],
      settings = []
    } = backup.data;

    if (mode === 'replace') {
      await Promise.all([
        Station.deleteMany({}),
        Customer.deleteMany({}),
        Session.deleteMany({}),
        SessionExtension.deleteMany({}),
        Invoice.deleteMany({}),
        Transaction.deleteMany({}),
        Expense.deleteMany({}),
        Setting.deleteMany({})
      ]);

      if (stations.length) await Station.insertMany(stations);
      if (customers.length) await Customer.insertMany(customers);
      if (sessions.length) await Session.insertMany(sessions);
      if (sessionExtensions.length) await SessionExtension.insertMany(sessionExtensions);
      if (invoices.length) await Invoice.insertMany(invoices);
      if (transactions.length) await Transaction.insertMany(transactions);
      if (expenses.length) await Expense.insertMany(expenses);
      if (settings.length) await Setting.insertMany(settings);
    } else {
      // Safe upsert merge mode preserving existing records
      const upsertMany = async (Model, docs) => {
        if (!docs.length) return;
        const ops = docs.map((doc) => ({
          updateOne: {
            filter: { _id: doc._id },
            update: { $setOnInsert: doc },
            upsert: true
          }
        }));
        await Model.bulkWrite(ops, { ordered: false });
      };

      await upsertMany(Station, stations);
      await upsertMany(Customer, customers);
      await upsertMany(Session, sessions);
      await upsertMany(SessionExtension, sessionExtensions);
      await upsertMany(Invoice, invoices);
      await upsertMany(Transaction, transactions);
      await upsertMany(Expense, expenses);
      await upsertMany(Setting, settings);
    }

    await ensureSeedData();
    broadcast('backup:restored', { mode });

    res.json({
      restored: true,
      mode,
      counts: {
        stations: stations.length,
        customers: customers.length,
        sessions: sessions.length,
        sessionExtensions: sessionExtensions.length,
        invoices: invoices.length,
        transactions: transactions.length,
        expenses: expenses.length
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
