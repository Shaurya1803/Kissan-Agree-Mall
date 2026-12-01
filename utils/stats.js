// Dashboard and report numbers. Pure functions over plain bill / expense objects.
const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;
const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const dayKey = (d) => { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const monthKey = (d) => dayKey(d).slice(0, 7);
const expenseMonthKey = (d) => new Date(d).toISOString().slice(0, 7); // expense dates are stored as UTC midnight
const active = (bills) => bills.filter((b) => b.status !== 'cancelled');
const cost = (b) => b.items.reduce((s, i) => s + i.qty * (i.costPrice || 0), 0);

function dailySales(bills, days, now = new Date()) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    out.push({ key: dayKey(d), label: String(d.getDate()), full: d.toDateString(), value: 0 });
  }
  const map = new Map(out.map((o) => [o.key, o]));
  active(bills).forEach((b) => { const o = map.get(dayKey(b.date)); if (o) o.value = r2(o.value + b.total); });
  return out;
}

function monthlySales(bills, months, now = new Date()) {
  const out = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: monthKey(d), label: MONTHS[d.getMonth()], full: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, value: 0 });
  }
  const map = new Map(out.map((o) => [o.key, o]));
  active(bills).forEach((b) => { const o = map.get(monthKey(b.date)); if (o) o.value = r2(o.value + b.total); });
  return out;
}

function todaySales(bills, now = new Date()) {
  const k = dayKey(now);
  const t = active(bills).filter((b) => dayKey(b.date) === k);
  return { total: r2(t.reduce((s, b) => s + b.total, 0)), count: t.length };
}

// sales minus cost of goods (from batch cost prices) = gross profit; minus expenses = net profit
function monthSummary(bills, expenses, key) {
  const mb = active(bills).filter((b) => monthKey(b.date) === key);
  const sales = mb.reduce((s, b) => s + b.total, 0);
  const cogs = mb.reduce((s, b) => s + cost(b), 0);
  const exp = expenses.filter((e) => expenseMonthKey(e.date) === key).reduce((s, e) => s + e.amount, 0);
  return { sales: r2(sales), cost: r2(cogs), gross: r2(sales - cogs), expenses: r2(exp), net: r2(sales - cogs - exp), count: mb.length };
}

const SEASONS = [
  { name: 'Kharif', months: 'Jun to Oct', has: (m) => m >= 6 && m <= 10 },
  { name: 'Rabi', months: 'Nov to Mar', has: (m) => m >= 11 || m <= 3 },
  { name: 'Zaid', months: 'Apr to May', has: (m) => m >= 4 && m <= 5 },
];
const seasonOf = (d) => SEASONS.find((s) => s.has(new Date(d).getMonth() + 1)).name;

// what sold in each crop season (by sales value), so the shop knows what to stock before the season starts
function seasonReport(bills) {
  const out = SEASONS.map((s) => ({ name: s.name, months: s.months, total: 0, items: new Map() }));
  active(bills).forEach((b) => {
    const s = out.find((x) => x.name === seasonOf(b.date));
    s.total += b.total;
    b.items.forEach((i) => {
      const e = s.items.get(i.name) || { name: i.name, unit: i.unit, qty: 0, amount: 0 };
      e.qty = r3(e.qty + i.qty); e.amount = r2(e.amount + i.amount);
      s.items.set(i.name, e);
    });
  });
  return out.map((s) => ({ name: s.name, months: s.months, total: r2(s.total), top: [...s.items.values()].sort((a, b) => b.amount - a.amount).slice(0, 5) }));
}

function categorySales(bills) {
  const m = new Map();
  active(bills).forEach((b) => b.items.forEach((i) => m.set(i.category || 'Other', r2((m.get(i.category || 'Other') || 0) + i.amount))));
  return [...m.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
}

module.exports = { dailySales, monthlySales, todaySales, monthSummary, seasonReport, seasonOf, categorySales, monthKey, expenseMonthKey };
