const mongoose = require('mongoose');
// Stock purchases are deliberately not a category: cost of goods comes from batch cost prices when billing.
const CATEGORIES = ['Rent', 'Salary', 'Electricity', 'Transport', 'Packaging', 'Repairs', 'Other'];
const expenseSchema = new mongoose.Schema({
  date: { type: Date, required: [true, 'Date is required'], default: Date.now },
  category: { type: String, enum: CATEGORIES, default: 'Other' },
  amount: { type: Number, required: [true, 'Amount is required'], min: [0.01, 'Amount must be more than zero'] },
  note: { type: String, trim: true, default: '' },
}, { timestamps: true });
const Expense = mongoose.model('Expense', expenseSchema);
Expense.CATEGORIES = CATEGORIES;
module.exports = Expense;
