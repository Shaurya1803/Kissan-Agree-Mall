const router = require('express').Router();
const Bill = require('../models/Bill');
const Expense = require('../models/Expense');
const Product = require('../models/Product');
const Farmer = require('../models/Farmer');
const Entry = require('../models/LedgerEntry');
const { isExpired, expiryInfo, SOON_DAYS } = require('../utils/expiry');
const { summarize, dueInfo } = require('../utils/ledger');
const S = require('../utils/stats');

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const DAY = 86400000;

router.get('/', wrap(async (req, res) => {
  const now = new Date();
  const from = new Date(Math.min(new Date(now.getFullYear(), now.getMonth(), 1).getTime(), now.getTime() - 14 * DAY));
  const monthStartUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
  const [bills, expenses, products, farmers, entries] = await Promise.all([
    Bill.find({ date: { $gte: from } }).lean(), Expense.find({ date: { $gte: monthStartUTC } }).lean(),
    Product.find(), Farmer.find().lean(), Entry.find().lean()]);

  // stock alerts
  const expired = products.filter((p) => p.expiredQty > 0);
  const soon = [];
  products.forEach((p) => p.batches.forEach((b) => {
    if (isExpired(b.expiry) || b.qty <= 0) return;
    const info = expiryInfo(b.expiry);
    if (info.days <= SOON_DAYS) soon.push({ p, b, info });
  }));
  soon.sort((a, b) => a.info.days - b.info.days);
  const low = products.filter((p) => p.stock <= p.minStock).sort((a, b) => a.stock - b.stock);

  // udhaar
  const by = {};
  entries.forEach((e) => { (by[e.farmer] = by[e.farmer] || []).push(e); });
  const rows = farmers.map((f) => ({ ...f, ...summarize(by[f._id] || []) }));
  const overdue = rows.filter((r) => r.nextDue && dueInfo(r.nextDue).days < 0).sort((a, b) => b.balance - a.balance);

  res.render('home/dashboard', {
    today: S.todaySales(bills, now), month: S.monthSummary(bills, expenses, S.monthKey(now)),
    monthLabel: now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    chart: S.dailySales(bills, 14, now),
    alerts: { expired, soon: soon.slice(0, 6), low: low.slice(0, 6) },
    udhaar: { outstanding: rows.reduce((s, r) => s + r.balance, 0), owing: rows.filter((r) => r.balance > 0).length, overdue: overdue.slice(0, 5), overdueCount: overdue.length },
  });
}));

router.get('/reports', wrap(async (req, res) => {
  const now = new Date();
  const [bills, expenses] = await Promise.all([
    Bill.find({ date: { $gte: new Date(now.getFullYear() - 3, now.getMonth(), 1) } }).lean(),
    Expense.find({ date: { $gte: new Date(Date.UTC(now.getFullYear() - 1, now.getMonth(), 1)) } }).lean()]);
  const months = S.monthlySales(bills, 12, now);
  res.render('home/reports', {
    months, table: months.map((m) => ({ label: m.full, ...S.monthSummary(bills, expenses, m.key) })).reverse(),
    seasons: S.seasonReport(bills), currentSeason: S.seasonOf(now), categories: S.categorySales(bills),
  });
}));

module.exports = router;
