const router = require('express').Router();
const mongoose = require('mongoose');
const Product = require('../models/Product');
const { toInput } = require('../utils/expiry');

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const notFound = () => Object.assign(new Error('Product not found'), { status: 404 });
const FIELDS = ['name', 'nameHi', 'category', 'unit', 'price', 'minStock'];
const formLocals = { categories: Product.CATEGORIES, units: Product.UNITS, toInput };

function readBatch(b = {}) {
  if (!b.batchNo || !b.expiry || b.qty === undefined || b.qty === '') return null;
  return { batchNo: b.batchNo.trim(), expiry: new Date(b.expiry), qty: Number(b.qty), costPrice: Number(b.costPrice || 0) };
}
const errorText = (e) => Object.values(e.errors).map((x) => x.message).join(', ');

router.param('id', async (req, res, next, id) => {
  try {
    if (!mongoose.isValidObjectId(id)) return next(notFound());
    req.product = await Product.findById(id);
    next(req.product ? undefined : notFound());
  } catch (e) { next(e); }
});

// list with search + category filter
router.get('/', wrap(async (req, res) => {
  const { q = '', category = '' } = req.query;
  const filter = {};
  if (q.trim()) filter.name = { $regex: q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (category) filter.category = category;
  const products = await Product.find(filter).sort({ name: 1 });
  res.render('products/index', { products, q, category, categories: Product.CATEGORIES });
}));

router.get('/new', (req, res) => {
  res.render('products/form', { ...formLocals, product: {}, isNew: true, error: null });
});

router.post('/', wrap(async (req, res) => {
  const p = new Product(Object.fromEntries(FIELDS.map((k) => [k, req.body[k]])));
  const batch = readBatch(req.body.batch);
  if (batch) p.batches.push(batch);
  try {
    await p.save();
  } catch (e) {
    if (e.name !== 'ValidationError') throw e;
    return res.status(400).render('products/form', { ...formLocals, product: { ...req.body }, isNew: true, error: errorText(e) });
  }
  res.redirect(`/products/${p._id}`);
}));

router.get('/:id', (req, res) => res.render('products/show', { product: req.product }));

router.get('/:id/edit', (req, res) => {
  res.render('products/form', { ...formLocals, product: req.product, isNew: false, error: null });
});

router.put('/:id', wrap(async (req, res) => {
  const p = req.product;
  FIELDS.forEach((k) => { p[k] = req.body[k]; });
  try {
    await p.save();
  } catch (e) {
    if (e.name !== 'ValidationError') throw e;
    return res.status(400).render('products/form', { ...formLocals, product: { _id: p._id, ...req.body }, isNew: false, error: errorText(e) });
  }
  res.redirect(`/products/${p._id}`);
}));

router.delete('/:id', wrap(async (req, res) => {
  await req.product.deleteOne();
  res.redirect('/products');
}));

// batches
router.post('/:id/batches', wrap(async (req, res) => {
  const batch = readBatch(req.body);
  if (batch) { req.product.batches.push(batch); await req.product.save(); }
  res.redirect(`/products/${req.product._id}`);
}));

router.delete('/:id/batches/:batchId', wrap(async (req, res) => {
  req.product.batches.pull(req.params.batchId);
  await req.product.save();
  res.redirect(`/products/${req.product._id}`);
}));

module.exports = router;
