const mongoose = require('mongoose');
const Product = require('../models/Product');
const Farmer = require('../models/Farmer');
const Entry = require('../models/LedgerEntry');
const Bill = require('../models/Bill');
const Counter = require('../models/Counter');
const { BillError, mergeItems, planLines, r2 } = require('../utils/allocate');
const { summarize } = require('../utils/ledger');

// Standalone MongoDB has no transactions, so stock is taken with guarded updates and put back if anything later fails.
async function putBack(ops) {
  for (const o of ops) await Product.updateOne({ _id: o.productId, 'batches._id': o.batchId }, { $inc: { 'batches.$.qty': o.qty } });
}

async function createBill({ items, farmerId, customerName, paymentType = 'cash', dueDate, discount = 0, date }) {
  if (!['cash', 'credit'].includes(paymentType)) throw new BillError('Choose cash or credit.');
  const wanted = mergeItems(items);
  const ids = [...wanted.keys()].filter((id) => mongoose.isValidObjectId(id));
  const products = await Product.find({ _id: { $in: ids } });
  const { lines, ops } = planLines(new Map(products.map((p) => [String(p._id), p])), wanted);

  const subtotal = r2(lines.reduce((s, l) => s + l.amount, 0));
  const disc = r2(Number(discount) || 0);
  if (disc < 0 || disc > subtotal) throw new BillError('Discount must be between zero and the bill subtotal.');
  const total = r2(subtotal - disc);

  let farmer = null;
  if (farmerId) {
    farmer = mongoose.isValidObjectId(farmerId) ? await Farmer.findById(farmerId) : null;
    if (!farmer) throw new BillError('The selected farmer was not found.');
  }
  if (paymentType === 'credit') {
    if (!farmer) throw new BillError('Credit (udhaar) bills need a farmer. Pick one, or switch to cash.');
    if (!dueDate || isNaN(new Date(dueDate))) throw new BillError('Choose a pay-by date for the credit bill.');
    if (total <= 0) throw new BillError('A credit bill needs a total above zero.');
  }

  const applied = [];
  let bill;
  try {
    for (const o of ops) {
      const res = await Product.updateOne(
        { _id: o.productId, batches: { $elemMatch: { _id: o.batchId, qty: { $gte: o.qty } } } },
        { $inc: { 'batches.$.qty': -o.qty } });
      if (res.modifiedCount !== 1) throw new BillError('Stock changed while billing. Please try again.');
      applied.push(o);
    }
    const seq = await Counter.next('bill');
    bill = await Bill.create({
      billNo: 'B-' + String(seq).padStart(4, '0'), date: date || new Date(),
      farmer: farmer ? farmer._id : undefined,
      customerName: farmer ? farmer.name : (customerName || '').trim() || 'Walk-in customer',
      paymentType, dueDate: paymentType === 'credit' ? new Date(dueDate) : undefined,
      items: lines, subtotal, discount: disc, total,
    });
    if (paymentType === 'credit') {
      await Entry.create({ farmer: farmer._id, type: 'credit', amount: total, note: `Bill ${bill.billNo}`, date: bill.date, dueDate: new Date(dueDate), bill: bill._id });
    }
    return bill;
  } catch (e) {
    await putBack(applied);
    if (bill) await Bill.deleteOne({ _id: bill._id });
    throw e;
  }
}

async function cancelBill(bill) {
  if (bill.status !== 'active') throw new BillError('This bill is already cancelled.');
  if (bill.paymentType === 'credit' && bill.farmer) {
    const others = await Entry.find({ farmer: bill.farmer, bill: { $ne: bill._id } }).lean();
    if (summarize(others).balance < 0) throw new BillError('This farmer has already paid part of this bill. Remove those payments from their ledger first, then cancel the bill.');
  }
  await putBack(bill.items.map((i) => ({ productId: i.product, batchId: i.batchId, qty: i.qty })));
  await Entry.deleteMany({ bill: bill._id });
  bill.status = 'cancelled';
  bill.cancelledAt = new Date();
  await bill.save();
}

module.exports = { createBill, cancelBill, BillError };
