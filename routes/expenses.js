const router = require('express').Router();
const mongoose = require('mongoose');
const Expense = require('../models/Expense');
const { toInput } = require('../utils/expiry');

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const monthOf = (q) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(q || '') ? q : new Date().toISOString().slice(0, 7));

async function renderList(res, month, error = null, status = 200, values = {}) {
  const [y, m] = month.split('-').map(Number);
  const list = await Expense.find({ date: { $gte: new Date(Date.UTC(y, m - 1, 1)), $lt: new Date(Date.UTC(y, m, 1)) } }).sort({ date: -1 }).lean();
  const total = list.reduce((s, e) => s + e.amount, 0);
  const by = {};
  list.forEach((e) => { by[e.category] = (by[e.category] || 0) + e.amount; });
  const breakdown = Object.entries(by).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  res.status(status).render('expenses/index', { list, total, breakdown, month, error, categories: Expense.CATEGORIES, values, today: toInput(new Date()) });
}

router.get('/', wrap((req, res) => renderList(res, monthOf(req.query.month))));

router.post('/', wrap(async (req, res) => {
  const { date, category, amount, note } = req.body;
  try {
    const e = await Expense.create({ date: date ? new Date(date) : undefined, category, amount: Number(amount), note });
    res.redirect(`/expenses?month=${e.date.toISOString().slice(0, 7)}`);
  } catch (err) {
    if (err.name !== 'ValidationError') throw err;
    await renderList(res, monthOf((date || '').slice(0, 7)), Object.values(err.errors).map((x) => x.message).join(', '), 400, req.body);
  }
}));

router.delete('/:id', wrap(async (req, res) => {
  const e = mongoose.isValidObjectId(req.params.id) ? await Expense.findByIdAndDelete(req.params.id) : null;
  res.redirect(`/expenses?month=${(e ? e.date : new Date()).toISOString().slice(0, 7)}`);
}));

module.exports = router;
