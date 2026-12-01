// npm run seed  -> inserts sample products so you can see the screens filled in
require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('./models/Product');
const Farmer = require('./models/Farmer');
const Entry = require('./models/LedgerEntry');
const Expense = require('./models/Expense');
const Bill = require('./models/Bill');
const Counter = require('./models/Counter');
const { createBill } = require('./services/billing');
const day = (n) => new Date(Date.now() + n * 86400000);

(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/krishi_shop');
  await Product.deleteMany({});
  await Farmer.deleteMany({});
  await Entry.deleteMany({});
  await Expense.deleteMany({});
  await Bill.deleteMany({});
  await Counter.deleteMany({});
  const prods = await Product.insertMany([
    { name: 'Wheat Seed HD-2967', nameHi: 'गेहूं बीज', category: 'Seed', unit: 'kg', price: 65, minStock: 50,
      batches: [{ batchNo: 'W-2411', expiry: day(200), qty: 300, costPrice: 52 }] },
    { name: 'Urea 45kg', nameHi: 'यूरिया', category: 'Fertilizer', unit: 'bag', price: 270, minStock: 10,
      batches: [{ batchNo: 'U-8890', expiry: day(400), qty: 8, costPrice: 242 }] },
    { name: 'Chlorpyrifos 20% EC', nameHi: 'क्लोरपायरीफॉस', category: 'Pesticide', unit: 'L', price: 420, minStock: 5,
      batches: [{ batchNo: 'C-117', expiry: day(-12), qty: 6, costPrice: 360 }, { batchNo: 'C-142', expiry: day(18), qty: 14, costPrice: 365 }] },
    { name: 'Soybean Seed JS-9560', nameHi: 'सोयाबीन बीज', category: 'Seed', unit: 'kg', price: 95, minStock: 40,
      batches: [{ batchNo: 'S-330', expiry: day(-3), qty: 25, costPrice: 78 }] },
  ]);
  const [ram, sita, mohan] = await Farmer.insertMany([
    { name: 'Ramesh Patel', phone: '9826012345', village: 'Barela' },
    { name: 'Sita Bai', phone: '9755098765', village: 'Panagar' },
    { name: 'Mohan Yadav', phone: '', village: 'Katni' },
  ]);
  await Entry.insertMany([
    { farmer: ram._id, type: 'credit', amount: 4200, note: 'Wheat seed 40 kg + urea', date: day(-40), dueDate: day(-10) },
    { farmer: ram._id, type: 'payment', amount: 1500, note: 'Cash', date: day(-20) },
    { farmer: sita._id, type: 'credit', amount: 1800, note: 'Pesticide 4 L', date: day(-5), dueDate: day(4) },
    { farmer: mohan._id, type: 'credit', amount: 950, note: 'Soybean seed', date: day(-15), dueDate: day(-2) },
    { farmer: mohan._id, type: 'payment', amount: 950, note: 'Paid in full', date: day(-1) },
  ]);
  // sample bills go through the real billing code, so stock, FIFO batches and ledger entries behave exactly as in use
  const pid = (n) => String(prods.find((p) => p.name.startsWith(n))._id);
  const fid = { Ramesh: ram._id, Sita: sita._id, Mohan: mohan._id };
  const plan = [[-45, 'Wheat', 15], [-41, 'Urea', 1], [-36, 'Wheat', 25, 'Ramesh', 'credit'], [-30, 'Chlorpyrifos', 2], [-24, 'Wheat', 10],
    [-19, 'Urea', 2, 'Sita', 'credit'], [-12, 'Chlorpyrifos', 3, 'Sita', 'credit'], [-9, 'Wheat', 18], [-6, 'Urea', 1], [-4, 'Wheat', 30, 'Mohan'],
    [-2, 'Chlorpyrifos', 1], [-1, 'Wheat', 6], [0, 'Wheat', 14, 'Ramesh', 'credit']];
  for (const [d, name, qty, farmer, pay] of plan) {
    await createBill({ items: [{ product: pid(name), qty }], farmerId: farmer ? fid[farmer] : undefined, paymentType: pay || 'cash', dueDate: day(d + 30), date: day(d) });
  }
  await Expense.insertMany([
    { date: day(-25), category: 'Rent', amount: 6000, note: 'Shop rent' }, { date: day(-20), category: 'Electricity', amount: 1450, note: '' },
    { date: day(-10), category: 'Salary', amount: 8000, note: 'Helper' }, { date: day(-5), category: 'Transport', amount: 900, note: 'Stock delivery' },
  ]);
  console.log('Seeded 4 products, 3 farmers, 13 bills and 4 expenses');
  await mongoose.disconnect();
})();
