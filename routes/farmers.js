const router = require('express').Router();
const mongoose = require('mongoose');
const Farmer = require('../models/Farmer');
const Entry = require('../models/LedgerEntry');
const { summarize, withRunning } = require('../utils/ledger');
const { toInput } = require('../utils/expiry');

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const notFound = () => Object.assign(new Error('Farmer not found'), { status: 404 });
const FIELDS = ['name', 'phone', 'village'];
const errorText = (e) => Object.values(e.errors).map((x) => x.message).join(', ');
const plusDays = (n) => toInput(new Date(Date.now() + n * 86400000));

router.param('id', async (req, res, next, id) => {
  try {
    if (!mongoose.isValidObjectId(id)) return next(notFound());
    req.farmer = await Farmer.findById(id);
    next(req.farmer ? undefined : notFound());
  } catch (e) { next(e); }
});

async function renderShow(res, farmer, error = null, status = 200) {
  const entries = await Entry.find({ farmer: farmer._id }).lean();
  const summary = summarize(entries);
  res.status(status).render('farmers/show', { farmer, summary, ledger: withRunning(entries).reverse(), error, defaultDue: plusDays(30) });
}

router.get('/', wrap(async (req, res) => {
  const { q = '', owing = '' } = req.query;
  const filter = {};
  if (q.trim()) {
    const rx = { $regex: q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    filter.$or = [{ name: rx }, { village: rx }, { phone: rx }];
  }
  const farmers = await Farmer.find(filter).sort({ name: 1 }).lean();
  const entries = await Entry.find({ farmer: { $in: farmers.map((f) => f._id) } }).lean();
  const byFarmer = {};
  entries.forEach((e) => { (byFarmer[e.farmer] = byFarmer[e.farmer] || []).push(e); });
  let rows = farmers.map((f) => ({ ...f, ...summarize(byFarmer[f._id] || []) }));
  const outstanding = rows.reduce((s, r) => s + r.balance, 0);
  const owingCount = rows.filter((r) => r.balance > 0).length;
  if (owing) rows = rows.filter((r) => r.balance > 0);
  res.render('farmers/index', { rows, q, owing, outstanding, owingCount, total: farmers.length });
}));

router.get('/new', (req, res) => res.render('farmers/form', { farmer: {}, isNew: true, error: null }));

router.post('/', wrap(async (req, res) => {
  const f = new Farmer(Object.fromEntries(FIELDS.map((k) => [k, req.body[k]])));
  try { await f.save(); } catch (e) {
    if (e.name !== 'ValidationError') throw e;
    return res.status(400).render('farmers/form', { farmer: req.body, isNew: true, error: errorText(e) });
  }
  res.redirect(`/farmers/${f._id}`);
}));

router.get('/:id', wrap((req, res) => renderShow(res, req.farmer)));
router.get('/:id/edit', (req, res) => res.render('farmers/form', { farmer: req.farmer, isNew: false, error: null }));

router.put('/:id', wrap(async (req, res) => {
  FIELDS.forEach((k) => { req.farmer[k] = req.body[k]; });
  try { await req.farmer.save(); } catch (e) {
    if (e.name !== 'ValidationError') throw e;
    return res.status(400).render('farmers/form', { farmer: { _id: req.farmer._id, ...req.body }, isNew: false, error: errorText(e) });
  }
  res.redirect(`/farmers/${req.farmer._id}`);
}));

router.delete('/:id', wrap(async (req, res) => {
  const { balance } = summarize(await Entry.find({ farmer: req.farmer._id }).lean());
  if (balance > 0) return renderShow(res, req.farmer, `Clear the pending balance of ₹${balance} before deleting this farmer.`, 400);
  await Entry.deleteMany({ farmer: req.farmer._id });
  await req.farmer.deleteOne();
  res.redirect('/farmers');
}));

// ledger entries
router.post('/:id/credit', wrap(async (req, res) => {
  try {
    await Entry.create({ farmer: req.farmer._id, type: 'credit', amount: Number(req.body.amount), note: req.body.note, dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined });
  } catch (e) {
    if (e.name !== 'ValidationError') throw e;
    return renderShow(res, req.farmer, errorText(e), 400);
  }
  res.redirect(`/farmers/${req.farmer._id}`);
}));

router.post('/:id/payment', wrap(async (req, res) => {
  const amount = Number(req.body.amount);
  const { balance } = summarize(await Entry.find({ farmer: req.farmer._id }).lean());
  if (amount > balance) return renderShow(res, req.farmer, `Payment of ₹${amount} is more than the pending balance of ₹${balance}.`, 400);
  try {
    await Entry.create({ farmer: req.farmer._id, type: 'payment', amount, note: req.body.note });
  } catch (e) {
    if (e.name !== 'ValidationError') throw e;
    return renderShow(res, req.farmer, errorText(e), 400);
  }
  res.redirect(`/farmers/${req.farmer._id}`);
}));

router.delete('/:id/entries/:entryId', wrap(async (req, res) => {
  await Entry.deleteOne({ _id: req.params.entryId, farmer: req.farmer._id, bill: null }) // bill entries go away only by cancelling the bill;
  res.redirect(`/farmers/${req.farmer._id}`);
}));

module.exports = router;
