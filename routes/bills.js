const router = require('express').Router();
const mongoose = require('mongoose');
const Bill = require('../models/Bill');
const Product = require('../models/Product');
const Farmer = require('../models/Farmer');
const Entry = require('../models/LedgerEntry');
const { createBill, cancelBill } = require('../services/billing');
const { summarize, fmtINR } = require('../utils/ledger');
const { toInput } = require('../utils/expiry');

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const notFound = () => Object.assign(new Error('Bill not found'), { status: 404 });
const plusDays = (n) => toInput(new Date(Date.now() + n * 86400000));

router.param('id', async (req, res, next, id) => {
  try {
    if (!mongoose.isValidObjectId(id)) return next(notFound());
    req.bill = await Bill.findById(id);
    next(req.bill ? undefined : notFound());
  } catch (e) { next(e); }
});

async function renderNew(res, initial, error = null, status = 200) {
  const [products, farmers, entries] = await Promise.all([Product.find().sort({ name: 1 }), Farmer.find().sort({ name: 1 }).lean(), Entry.find().lean()]);
  const by = {};
  entries.forEach((e) => { (by[e.farmer] = by[e.farmer] || []).push(e); });
  res.status(status).render('bills/new', {
    error, initial,
    products: products.map((p) => ({ id: String(p._id), name: p.name, nameHi: p.nameHi, unit: p.unit, price: p.price, stock: p.stock })),
    farmers: farmers.map((f) => ({ ...f, balance: summarize(by[f._id] || []).balance })),
  });
}

async function renderShow(res, bill, error = null, status = 200) {
  const farmerExists = bill.farmer ? await Farmer.exists({ _id: bill.farmer }) : null;
  res.status(status).render('bills/show', { bill, error, farmerExists: !!farmerExists });
}

router.get('/', wrap(async (req, res) => {
  const q = (req.query.q || '').trim();
  const filter = {};
  if (q) { const rx = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }; filter.$or = [{ billNo: rx }, { customerName: rx }]; }
  const bills = await Bill.find(filter).sort({ date: -1 }).limit(100).lean();
  res.render('bills/index', { bills, q });
}));

router.get('/new', wrap((req, res) => renderNew(res, { farmer: '', customerName: '', paymentType: 'cash', dueDate: plusDays(30), discount: '', items: [] })));

router.post('/', wrap(async (req, res) => {
  const b = req.body;
  const items = (Array.isArray(b.items) ? b.items : Object.values(b.items || {})).map((i) => ({ product: i.product, qty: i.qty }));
  try {
    const bill = await createBill({ items, farmerId: b.farmer, customerName: b.customerName, paymentType: b.paymentType, dueDate: b.dueDate, discount: b.discount });
    res.redirect(`/bills/${bill._id}`);
  } catch (e) {
    if (e.name !== 'BillError' && e.name !== 'ValidationError') throw e;
    await renderNew(res, { farmer: b.farmer || '', customerName: b.customerName || '', paymentType: b.paymentType || 'cash', dueDate: b.dueDate || plusDays(30), discount: b.discount || '', items }, e.message, 400);
  }
}));

router.get('/:id', wrap((req, res) => renderShow(res, req.bill)));

router.post('/:id/cancel', wrap(async (req, res) => {
  try { await cancelBill(req.bill); } catch (e) {
    if (e.name !== 'BillError') throw e;
    return renderShow(res, req.bill, e.message, 400);
  }
  res.redirect(`/bills/${req.bill._id}`);
}));

module.exports = router;
