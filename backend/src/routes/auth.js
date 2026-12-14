const express = require('express');
const User = require('../models/User');
const { hashPassword, verifyPassword, signToken, requireAuth, requireAdmin } = require('../utils/auth');

const router = express.Router();

router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const user = await User.findOne({ username: String(username).trim().toLowerCase(), active: true });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const payload = {
      id: String(user._id),
      username: user.username,
      name: user.name,
      role: user.role
    };
    const token = signToken(payload);
    res.json({ token, user: payload });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.get('/users', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const users = await User.find().select('-passwordHash').sort({ role: 1, name: 1 }).lean();
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

router.post('/users', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { username, name, password, role = 'staff' } = req.body;
    if (!username || !name || !password) {
      return res.status(400).json({ error: 'Username, name, and password are required' });
    }
    const created = await User.create({
      username: String(username).trim().toLowerCase(),
      name: String(name).trim(),
      role: role === 'admin' ? 'admin' : 'staff',
      passwordHash: hashPassword(password)
    });
    res.status(201).json({
      user: { id: created._id, username: created.username, name: created.name, role: created.role, active: created.active }
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Username already exists' });
    }
    next(err);
  }
});

router.patch('/users/:id/toggle', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.user.id)) {
      return res.status(400).json({ error: 'You cannot disable your own active admin account' });
    }
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.active = !user.active;
    await user.save();
    res.json({
      user: { _id: user._id, username: user.username, name: user.name, role: user.role, active: user.active }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        error: 'Current password and a new password (min 6 characters) are required'
      });
    }
    const user = await User.findById(req.user.id);
    if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }
    user.passwordHash = hashPassword(newPassword);
    await user.save();
    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
