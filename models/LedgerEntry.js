const mongoose = require('mongoose');

// One row in a farmer's udhaar book. "credit" = goods given on credit, "payment" = money received.
// Step 3 (billing) will create "credit" entries automatically when a bill is put on credit.
const ledgerEntrySchema = new mongoose.Schema(
  {
    farmer: { type: mongoose.Schema.Types.ObjectId, ref: 'Farmer', required: true, index: true },
    type: { type: String, enum: ['credit', 'payment'], required: true },
    amount: { type: Number, required: [true, 'Amount is required'], min: [0.01, 'Amount must be more than zero'] },
    note: { type: String, trim: true, default: '' },
    date: { type: Date, default: Date.now },
    dueDate: { type: Date }, // credit entries only
    bill: { type: mongoose.Schema.Types.ObjectId, ref: 'Bill' }, // set when the credit came from a bill
  },
  { timestamps: true }
);

module.exports = mongoose.model('LedgerEntry', ledgerEntrySchema);
