const mongoose = require('mongoose');

const farmerSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Farmer name is required'], trim: true },
    phone: { type: String, trim: true, default: '', match: [/^([6-9]\d{9})?$/, 'Phone must be a 10-digit mobile number'] },
    village: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Farmer', farmerSchema);
