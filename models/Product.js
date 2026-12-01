const mongoose = require('mongoose');
const { isExpired } = require('../utils/expiry');

const CATEGORIES = ['Seed', 'Pesticide', 'Fertilizer', 'Other'];
const UNITS = ['kg', 'g', 'L', 'ml', 'packet', 'bag', 'piece'];

const batchSchema = new mongoose.Schema({
  batchNo: { type: String, required: [true, 'Batch number is required'], trim: true },
  expiry: { type: Date, required: [true, 'Expiry date is required'] },
  qty: { type: Number, required: [true, 'Quantity is required'], min: [0, 'Quantity cannot be negative'] },
  costPrice: { type: Number, min: 0, default: 0 },
});

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Product name is required'], trim: true },
    nameHi: { type: String, trim: true, default: '' }, // Hindi name, used on printed bills later
    category: { type: String, enum: CATEGORIES, default: 'Seed' },
    unit: { type: String, enum: UNITS, default: 'kg' },
    price: { type: Number, required: [true, 'Selling price is required'], min: [0, 'Price cannot be negative'] },
    minStock: { type: Number, default: 5, min: 0 },
    batches: [batchSchema],
  },
  { timestamps: true }
);

// sellable stock = quantity in batches that have not expired
productSchema.virtual('stock').get(function () {
  return this.batches.filter((b) => !isExpired(b.expiry)).reduce((s, b) => s + b.qty, 0);
});
productSchema.virtual('expiredQty').get(function () {
  return this.batches.filter((b) => isExpired(b.expiry)).reduce((s, b) => s + b.qty, 0);
});
// earliest expiry among batches that still have sellable stock
productSchema.virtual('nearestExpiry').get(function () {
  const live = this.batches.filter((b) => !isExpired(b.expiry) && b.qty > 0).map((b) => b.expiry.getTime());
  return live.length ? new Date(Math.min(...live)) : null;
});

const Product = mongoose.model('Product', productSchema);
Product.CATEGORIES = CATEGORIES;
Product.UNITS = UNITS;
module.exports = Product;
