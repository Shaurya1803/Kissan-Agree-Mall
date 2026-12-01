const mongoose = require('mongoose');
const { Schema } = mongoose;

// One line per batch used. A product sold from two batches shows as two lines, so the bill always states the exact batch and expiry.
const itemSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product' },
  batchId: Schema.Types.ObjectId,
  name: String, nameHi: String, category: String, unit: String,
  batchNo: String, expiry: Date,
  qty: Number, rate: Number,
  costPrice: { type: Number, default: 0 }, // snapshot of the batch cost, used for profit
  amount: Number,
}, { _id: false });

const billSchema = new Schema({
  billNo: { type: String, unique: true, index: true },
  date: { type: Date, default: Date.now, index: true },
  farmer: { type: Schema.Types.ObjectId, ref: 'Farmer' },
  customerName: { type: String, default: 'Walk-in customer' },
  paymentType: { type: String, enum: ['cash', 'credit'], default: 'cash' },
  dueDate: Date,
  items: [itemSchema],
  subtotal: Number, discount: { type: Number, default: 0 }, total: Number,
  status: { type: String, enum: ['active', 'cancelled'], default: 'active' },
  cancelledAt: Date,
}, { timestamps: true });

module.exports = mongoose.model('Bill', billSchema);
