const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const { createApp } = require('../src/server');
const { ensureSeedData } = require('../src/utils/seed');
const Session = require('../src/models/Session');

function apiCall(baseUrl, method, urlPath, body, token = '') {
  return new Promise((resolve, reject) => {
    const url = new URL(urlPath, baseUrl);
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      url,
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {})
        }
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          const parsed = data ? JSON.parse(data) : {};
          if (res.statusCode >= 400) {
            const err = new Error(`HTTP ${res.statusCode}: ${parsed.error || data}`);
            err.status = res.statusCode;
            return reject(err);
          }
          resolve(parsed);
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runAcceptanceTests() {
  const testDbPath = path.resolve(__dirname, '../data/test-acceptance-db');
  fs.rmSync(testDbPath, { recursive: true, force: true });
  fs.mkdirSync(testDbPath, { recursive: true });

  const localMongod = path.resolve(__dirname, '../.mongodb-bin/mongod.exe');
  const binaryOpts = fs.existsSync(localMongod) ? { systemBinary: localMongod } : undefined;

  let mongod = await MongoMemoryServer.create({
    ...(binaryOpts ? { binary: binaryOpts } : {}),
    instance: { dbName: 'nxtgencafe_test', dbPath: testDbPath, storageEngine: 'wiredTiger' }
  });
  await mongoose.connect(mongod.getUri('nxtgencafe_test'));
  await ensureSeedData();

  let app = createApp();
  let server = app.listen(0);
  let baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    console.log('0. Verifying admin routes reject unauthenticated access (401)...');
    await assert.rejects(
      () => apiCall(baseUrl, 'GET', '/api/invoices'),
      (err) => err.status === 401
    );

    console.log('0b. Verifying Admin login & Public Customer Session Booking (mobile required)...');
    const pubStations = await apiCall(baseUrl, 'GET', '/api/public/stations');
    const pubPs5 = pubStations.stations.find((s) => s.name === 'PS5 02');
    await assert.rejects(
      () =>
        apiCall(baseUrl, 'POST', '/api/public/bookings', {
          stationId: pubPs5._id,
          customerName: 'No Phone Booking',
          durationMinutes: 60
        }),
      (err) => err.status === 400
    );
    const bookingRes = await apiCall(baseUrl, 'POST', '/api/public/bookings', {
      stationId: pubPs5._id,
      customerName: 'Karan Verma',
      customerMobile: '9876500001',
      durationMinutes: 60
    });
    assert.equal(bookingRes.booking.status, 'pending');

    const loginRes = await apiCall(baseUrl, 'POST', '/api/auth/login', {
      username: 'admin',
      password: 'admin123'
    });
    const token = loginRes.token;
    assert.ok(token, 'JWT token should be returned');

    console.log('1. Finding PS5 01 station at ₹200/hr...');
    const { stations } = await apiCall(baseUrl, 'GET', '/api/stations', null, token);
    const ps5 = stations.find((s) => s.name === 'PS5 01');
    assert.ok(ps5, 'PS5 01 station should exist');
    assert.equal(ps5.hourlyRate, 200);

    console.log('2. Starting 1-hour PS5 session at ₹200/hr...');
    const { session } = await apiCall(
      baseUrl,
      'POST',
      '/api/sessions',
      {
        stationId: ps5._id,
        customerName: 'Aarav Sharma',
        customerMobile: '9876500001',
        durationMinutes: 60,
        staffName: 'Admin'
      },
      token
    );
    assert.equal(session.originalAmount, 200);
    assert.equal(session.totalBill, 200);
    const origStart = new Date(session.startTime).getTime();
    const origEnd = new Date(session.originalEndTime).getTime();

    console.log('3. Previewing & extending by 30 minutes (+₹100)...');
    const { preview: prev1 } = await apiCall(
      baseUrl,
      'POST',
      `/api/sessions/${session._id}/extend/preview`,
      { additionalMinutes: 30 },
      token
    );
    assert.equal(prev1.additionalCharge, 100);
    assert.equal(prev1.updatedTotalBill, 300);

    const extKey1 = 'test-ext-key-1';
    const extRes1 = await apiCall(
      baseUrl,
      'POST',
      `/api/sessions/${session._id}/extend`,
      {
        additionalMinutes: 30,
        idempotencyKey: extKey1,
        staffName: 'Rahul (Staff)'
      },
      token
    );
    assert.equal(extRes1.duplicate, false);
    assert.equal(extRes1.session.totalBill, 300);
    assert.equal(extRes1.session.extensionCharges, 100);
    assert.equal(new Date(extRes1.session.startTime).getTime(), origStart);
    assert.equal(new Date(extRes1.session.originalEndTime).getTime(), origEnd);
    assert.equal(new Date(extRes1.session.currentEndTime).getTime() - origEnd, 30 * 60000);

    console.log('4. Verifying duplicate submission prevention...');
    const dupRes = await apiCall(
      baseUrl,
      'POST',
      `/api/sessions/${session._id}/extend`,
      {
        additionalMinutes: 30,
        idempotencyKey: extKey1,
        staffName: 'Rahul (Staff)'
      },
      token
    );
    assert.equal(dupRes.duplicate, true);
    assert.equal(dupRes.session.totalBill, 300);

    console.log('5. Extending again by 1 hour (60 minutes -> total ₹500)...');
    const extRes2 = await apiCall(
      baseUrl,
      'POST',
      `/api/sessions/${session._id}/extend`,
      {
        additionalMinutes: 60,
        idempotencyKey: 'test-ext-key-2',
        staffName: 'Priya (Staff)'
      },
      token
    );
    assert.equal(extRes2.session.totalBill, 500);
    assert.equal(extRes2.session.extensionCharges, 300);
    assert.equal(extRes2.session.extendedMinutes, 90);
    assert.equal(extRes2.session.totalMinutes, 150);

    console.log('6. Ending session and generating invoice...');
    const endRes = await apiCall(
      baseUrl,
      'POST',
      `/api/sessions/${session._id}/end`,
      {
        amountPaid: 500,
        paymentMethod: 'UPI',
        staffName: 'Admin'
      },
      token
    );
    const invoiceId = endRes.invoice._id;
    assert.equal(endRes.invoice.finalAmount, 500);

    console.log('7. Simulating full server & MongoDB restart to verify persistence...');
    await new Promise((r) => server.close(r));
    await mongoose.connection.db.admin().command({ fsync: 1 });
    await mongoose.disconnect();
    await mongod.stop({ doCleanup: false });

    mongod = await MongoMemoryServer.create({
      ...(binaryOpts ? { binary: binaryOpts } : {}),
      instance: { dbName: 'nxtgencafe_test', dbPath: testDbPath, storageEngine: 'wiredTiger' }
    });
    await mongoose.connect(mongod.getUri('nxtgencafe_test'));
    app = createApp();
    server = app.listen(0);
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    console.log('8. Checking Billing History after restart...');
    const history = await apiCall(
      baseUrl,
      'GET',
      `/api/invoices?q=${encodeURIComponent(endRes.invoice.invoiceNumber)}`,
      null,
      token
    );
    assert.equal(history.invoices.length, 1);
    assert.equal(history.invoices[0].finalAmount, 500);

    console.log('9. Opening Invoice Details and verifying extensions & transactions...');
    const invDetails = await apiCall(baseUrl, 'GET', `/api/invoices/${invoiceId}`, null, token);
    assert.equal(invDetails.extensions.length, 2);
    assert.equal(invDetails.extensions[0].calculatedCharge, 100);
    assert.equal(invDetails.extensions[1].calculatedCharge, 200);
    assert.equal(invDetails.transactions.length, 1);
    assert.equal(invDetails.transactions[0].amount, 500);

    console.log('10. Checking Monthly Analytics for ₹500 revenue and no double counting...');
    const analytics = await apiCall(baseUrl, 'GET', '/api/analytics/overview?preset=thisMonth', null, token);
    assert.equal(analytics.revenue.thisMonth, 500);
    assert.equal(analytics.revenue.selectedPeriod, 500);
    assert.equal(analytics.devices.ps5Revenue, 500);
    assert.equal(analytics.payments.upiCollection, 500);
    assert.equal(analytics.sessions.extended, 1);

    console.log('11. Verifying Expenses & Net Profit calculation...');
    await apiCall(
      baseUrl,
      'POST',
      '/api/expenses',
      {
        title: 'Electricity',
        category: 'Electricity',
        amount: 150,
        recordedBy: 'Admin'
      },
      token
    );
    const analyticsAfterExp = await apiCall(
      baseUrl,
      'GET',
      '/api/analytics/overview?preset=thisMonth',
      null,
      token
    );
    assert.equal(analyticsAfterExp.financial.totalRevenue, 500);
    assert.equal(analyticsAfterExp.financial.totalExpenses, 150);
    assert.equal(analyticsAfterExp.financial.estimatedNetProfit, 350);

    console.log('12. Verifying expired session reactivation, booking seating, customer addition, and backup...');
    const seated = await apiCall(
      baseUrl,
      'POST',
      `/api/bookings/${bookingRes.booking._id}/seat`,
      {},
      token
    );
    assert.equal(seated.booking.status, 'seated');
    assert.equal(seated.session.customerName, 'Karan Verma', 'Seated session must show booking customer name even when mobile matches prior customer');

    const { stations: liveAfterSeat } = await apiCall(baseUrl, 'GET', '/api/stations', null, token);
    const seatedStation = liveAfterSeat.find((s) => s.name === 'PS5 02');
    assert.equal(seatedStation.activeSessionId.customerName, 'Karan Verma');

    const custList = await apiCall(baseUrl, 'GET', '/api/customers', null, token);
    assert.ok(custList.customers.some((c) => c.name === 'Karan Verma'), 'Seated booking customer must appear in Customers');
    assert.ok(custList.customers.some((c) => c.name === 'Aarav Sharma'), 'Prior customer must remain in Customers');

    await apiCall(baseUrl, 'POST', `/api/sessions/${seated.session._id}/cancel`, { reason: 'Test' }, token);

    const { stations: st2 } = await apiCall(baseUrl, 'GET', '/api/stations', null, token);
    const pc1 = st2.find((s) => s.name === 'PC 01');
    const { session: expSess } = await apiCall(
      baseUrl,
      'POST',
      '/api/sessions',
      {
        stationId: pc1._id,
        customerName: 'Riya',
        customerMobile: '9876500002',
        durationMinutes: 60
      },
      token
    );
    await Session.findByIdAndUpdate(expSess._id, {
      $set: { currentEndTime: new Date(Date.now() - 10 * 60000) }
    });
    const reactRes = await apiCall(
      baseUrl,
      'POST',
      `/api/sessions/${expSess._id}/extend`,
      {
        additionalMinutes: 30,
        idempotencyKey: 'react-key-1',
        actionType: 'reactivate',
        staffName: 'Admin'
      },
      token
    );
    assert.equal(reactRes.extension.actionType, 'reactivate');
    assert.ok(new Date(reactRes.session.currentEndTime).getTime() > Date.now());
    await apiCall(baseUrl, 'POST', `/api/sessions/${expSess._id}/cancel`, { reason: 'Test cleanup' }, token);

    const backup = await apiCall(baseUrl, 'GET', '/api/backup/export', null, token);
    assert.equal(backup.counts.invoices, 1);

    console.log('13. Verifying walk-in sessions without mobile & same-name disambiguation...');
    const { stations: st3 } = await apiCall(baseUrl, 'GET', '/api/stations', null, token);
    const pc2 = st3.find((s) => s.name === 'PC 02');
    const pc3 = st3.find((s) => s.name === 'PC 03');
    const { session: walk1 } = await apiCall(
      baseUrl,
      'POST',
      '/api/sessions',
      { stationId: pc2._id, customerName: 'Rahul', durationMinutes: 60 },
      token
    );
    const { session: walk2 } = await apiCall(
      baseUrl,
      'POST',
      '/api/sessions',
      { stationId: pc3._id, customerName: 'Rahul', durationMinutes: 60 },
      token
    );
    assert.ok(walk1.customerCode && walk2.customerCode);
    assert.notEqual(walk1.customerCode, walk2.customerCode, 'Two same-name walk-ins must get distinct customerCodes');
    assert.notEqual(String(walk1.customerId), String(walk2.customerId));
    await apiCall(baseUrl, 'POST', `/api/sessions/${walk1._id}/cancel`, { reason: 'Test' }, token);
    await apiCall(baseUrl, 'POST', `/api/sessions/${walk2._id}/cancel`, { reason: 'Test' }, token);

    console.log('ALL ACCEPTANCE & AUTH TESTS PASSED SUCCESSFULLY!');
  } finally {
    await new Promise((r) => server.close(r));
    await mongoose.disconnect();
    await mongod.stop();
    fs.rmSync(testDbPath, { recursive: true, force: true });
  }
}

runAcceptanceTests().catch((err) => {
  console.error('ACCEPTANCE TEST FAILED:', err);
  process.exit(1);
});
