const Station = require('../models/Station');
const Setting = require('../models/Setting');
const User = require('../models/User');
const Customer = require('../models/Customer');
const { hashPassword } = require('./auth');
const { backfillCustomerCodes } = require('./customerHelper');

const DEFAULT_STATIONS = [
  { name: 'PS5 01', deviceType: 'PS5', hourlyRate: 200, specs: '' },
  { name: 'PS5 02', deviceType: 'PS5', hourlyRate: 200, specs: '' },
  { name: 'PS5 03', deviceType: 'PS5', hourlyRate: 250, specs: '' },
  { name: 'PC 01', deviceType: 'PC', hourlyRate: 100, specs: '' },
  { name: 'PC 02', deviceType: 'PC', hourlyRate: 100, specs: '' },
  { name: 'PC 03', deviceType: 'PC', hourlyRate: 120, specs: '' },
  { name: 'PC 04', deviceType: 'PC', hourlyRate: 120, specs: '' },
  { name: 'Xbox 01', deviceType: 'Xbox', hourlyRate: 180, specs: '' },
  { name: 'Xbox 02', deviceType: 'Xbox', hourlyRate: 180, specs: '' }
];

async function ensureSeedData() {
  await Customer.syncIndexes().catch(() => {});
  await backfillCustomerCodes().catch(() => {});

  const existingSettings = await Setting.findOne({ key: 'default' });
  if (!existingSettings) {
    await Setting.create({ key: 'default' });
  }

  const stationCount = await Station.countDocuments();
  if (stationCount === 0) {
    await Station.insertMany(DEFAULT_STATIONS);
  }

  const userCount = await User.countDocuments();
  if (userCount === 0) {
    await User.insertMany([
      {
        username: 'admin',
        name: 'Admin',
        role: 'admin',
        passwordHash: hashPassword('admin123')
      },
      {
        username: 'staff',
        name: 'Rahul (Staff)',
        role: 'staff',
        passwordHash: hashPassword('staff123')
      }
    ]);
  }
}

module.exports = { ensureSeedData, DEFAULT_STATIONS };
