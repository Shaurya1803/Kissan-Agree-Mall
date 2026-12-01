const mongoose = require('mongoose');
// Atomic counters, used for bill numbers (B-0001, B-0002, ...)
const Counter = mongoose.model('Counter', new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } }));
Counter.next = async (name) => (await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { new: true, upsert: true })).seq;
module.exports = Counter;
