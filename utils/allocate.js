// Pure billing logic (no database): merge items, then pick batches earliest-expiry-first and block expired stock.
const { isExpired } = require('./expiry');

const COUNT_UNITS = ['packet', 'bag', 'piece'];
const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;

class BillError extends Error {
  constructor(message) { super(message); this.name = 'BillError'; this.status = 400; }
}

// [{product, qty}, ...] -> Map(productId -> total qty); the same product entered twice is combined
function mergeItems(items) {
  const wanted = new Map();
  for (const it of items || []) {
    if (!it || !it.product) continue;
    const q = r3(Number(it.qty));
    if (!(q > 0)) throw new BillError('Enter a quantity greater than zero for every item.');
    wanted.set(String(it.product), r3((wanted.get(String(it.product)) || 0) + q));
  }
  if (!wanted.size) throw new BillError('Add at least one item to the bill.');
  return wanted;
}

// productsById: Map(id -> product doc), wanted: Map(id -> qty). Returns bill lines and the stock deductions to apply.
function planLines(productsById, wanted) {
  const lines = [], ops = [];
  for (const [pid, qty] of wanted) {
    const p = productsById.get(pid);
    if (!p) throw new BillError('One of the products no longer exists.');
    if (COUNT_UNITS.includes(p.unit) && !Number.isInteger(qty)) throw new BillError(`${p.name} is sold in whole ${p.unit}s.`);
    const batches = p.batches.filter((b) => !isExpired(b.expiry) && b.qty > 0).sort((a, b) => a.expiry - b.expiry);
    const available = r3(batches.reduce((s, b) => s + b.qty, 0));
    if (qty > available) throw new BillError(`Only ${available} ${p.unit} of ${p.name} can be sold. Expired batches are blocked.`);
    let left = qty;
    for (const b of batches) {
      if (left <= 0) break;
      const take = r3(Math.min(b.qty, left));
      left = r3(left - take);
      lines.push({ product: p._id, batchId: b._id, name: p.name, nameHi: p.nameHi, category: p.category, unit: p.unit,
        batchNo: b.batchNo, expiry: b.expiry, qty: take, rate: p.price, costPrice: b.costPrice || 0, amount: r2(take * p.price) });
      ops.push({ productId: p._id, batchId: b._id, qty: take });
    }
  }
  return { lines, ops };
}

module.exports = { BillError, mergeItems, planLines, r2, r3 };
