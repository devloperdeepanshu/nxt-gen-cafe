const Customer = require('../models/Customer');

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function generateCustomerCode() {
  const last = await Customer.findOne({ customerCode: { $regex: '^C-\\d+$' } })
    .sort({ customerCode: -1 })
    .select('customerCode')
    .lean();

  let next = 1;
  if (last && last.customerCode) {
    const parsed = parseInt(last.customerCode.replace('C-', ''), 10);
    if (!Number.isNaN(parsed)) next = parsed + 1;
  }
  return `C-${String(next).padStart(4, '0')}`;
}

async function backfillCustomerCodes() {
  const missing = await Customer.find({
    $or: [{ customerCode: { $exists: false } }, { customerCode: '' }, { customerCode: null }]
  }).sort({ createdAt: 1 });

  for (const cust of missing) {
    cust.customerCode = await generateCustomerCode();
    await cust.save();
  }
}

async function upsertCustomer({ customerId, name, mobile = '', email, notes }) {
  if (customerId) {
    const foundById = await Customer.findById(customerId);
    if (foundById) return { customer: foundById, existing: true };
  }

  const cleanMobile = String(mobile || '').trim();
  const cleanName = String(name || '').trim();

  if (cleanMobile) {
    const customer = await Customer.findOne({
      mobile: cleanMobile,
      name: { $regex: `^${escapeRegex(cleanName)}$`, $options: 'i' }
    });

    if (customer) {
      let changed = false;
      if (!customer.customerCode) {
        customer.customerCode = await generateCustomerCode();
        changed = true;
      }
      if (email !== undefined && customer.email !== email) {
        customer.email = email;
        changed = true;
      }
      if (notes !== undefined && customer.notes !== notes) {
        customer.notes = notes;
        changed = true;
      }
      if (changed) await customer.save();
      return { customer, existing: true };
    }
  }

  const customerCode = await generateCustomerCode();
  const created = await Customer.create({
    customerCode,
    name: cleanName,
    mobile: cleanMobile,
    email: email || '',
    notes: notes || ''
  });
  return { customer: created, existing: false };
}

module.exports = { upsertCustomer, generateCustomerCode, backfillCustomerCodes };
