require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { connectDB } = require('./config/db');
const { ensureSeedData } = require('./utils/seed');
const { addClient } = require('./utils/realtime');
const { requireAuth } = require('./utils/auth');

const authRoutes = require('./routes/auth');
const publicRoutes = require('./routes/public');
const bookingsRoutes = require('./routes/bookings');
const stationsRoutes = require('./routes/stations');
const customersRoutes = require('./routes/customers');
const settingsRoutes = require('./routes/settings');
const sessionsRoutes = require('./routes/sessions');
const invoicesRoutes = require('./routes/invoices');
const analyticsRoutes = require('./routes/analytics');
const expensesRoutes = require('./routes/expenses');
const backupRoutes = require('./routes/backup');

function createApp() {
  const app = express();
  app.use(
    cors({
      origin: true,
      allowedHeaders: ['Content-Type', 'Authorization'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
    })
  );
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'nxt-gen-cafe-api', time: new Date().toISOString() });
  });

  // Public & Auth routes
  app.use('/api/auth', authRoutes);
  app.use('/api/public', publicRoutes);

  // Protected SSE stream
  app.get('/api/events', requireAuth, (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    addClient(res);
  });

  // Protected Admin/Staff POS & Management APIs
  app.use('/api/bookings', requireAuth, bookingsRoutes);
  app.use('/api/stations', requireAuth, stationsRoutes);
  app.use('/api/customers', requireAuth, customersRoutes);
  app.use('/api/settings', requireAuth, settingsRoutes);
  app.use('/api/sessions', requireAuth, sessionsRoutes);
  app.use('/api/invoices', requireAuth, invoicesRoutes);
  app.use('/api/analytics', requireAuth, analyticsRoutes);
  app.use('/api/expenses', requireAuth, expensesRoutes);
  app.use('/api/backup', requireAuth, backupRoutes);

  // Serve built React frontend in single-port production mode when available
  const frontendBuildPath = path.resolve(__dirname, '../../frontend/build');
  if (fs.existsSync(frontendBuildPath)) {
    app.use(express.static(frontendBuildPath));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(frontendBuildPath, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal Server Error'
    });
  });

  return app;
}

async function startServer(port = process.env.PORT || 5000) {
  const dbInfo = await connectDB();
  await ensureSeedData();
  const app = createApp();
  const server = app.listen(port, () => {
    console.log(`[API] Server listening on http://localhost:${port} (${dbInfo.mode})`);
  });
  return { app, server, dbInfo };
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[Startup Failed]', err);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
