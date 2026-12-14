const express = require('express');
const Expense = require('../models/Expense');
const { resolveDateRange } = require('../utils/dateRanges');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { preset = 'all', startDate, endDate, category } = req.query;
    const { start, end } = resolveDateRange(preset, startDate, endDate);

    const filter = {};
    if (start || end) {
      filter.expenseDate = {};
      if (start) filter.expenseDate.$gte = start;
      if (end) filter.expenseDate.$lte = end;
    }
    if (category && category !== 'All') filter.category = category;

    const expenses = await Expense.find(filter).sort({ expenseDate: -1 }).limit(300).lean();
    const total = expenses.reduce((sum, e) => sum + e.amount, 0);

    res.json({ expenses, total: Math.round(total * 100) / 100 });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { title, category = 'Other', amount, paymentMethod = 'Cash', expenseDate, notes = '', recordedBy = 'Admin' } =
      req.body;
    if (!title || amount === undefined || Number(amount) < 0) {
      return res.status(400).json({ error: 'Title and valid non-negative amount are required' });
    }

    const expense = await Expense.create({
      title: String(title).trim(),
      category,
      amount: Number(amount),
      paymentMethod,
      expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
      notes,
      recordedBy
    });

    res.status(201).json({ expense });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await Expense.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Expense not found' });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
