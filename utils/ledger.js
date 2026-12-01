const DAY = 86400000;
const round = (n) => Math.round(n * 100) / 100;
function todayUTC() { const n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); }

// Payments settle the oldest credit first (FIFO), so the next due date is the earliest credit that is still unpaid.
function summarize(entries) {
  const sorted = [...entries].sort((a, b) => new Date(a.date) - new Date(b.date));
  const totalPaid = sorted.filter((e) => e.type === 'payment').reduce((s, e) => s + e.amount, 0);
  let left = totalPaid, totalCredit = 0, nextDue = null;
  for (const e of sorted.filter((x) => x.type === 'credit')) {
    totalCredit += e.amount;
    const covered = Math.min(left, e.amount);
    left -= covered;
    if (e.amount - covered > 0.005 && e.dueDate && (!nextDue || new Date(e.dueDate) < new Date(nextDue))) nextDue = e.dueDate;
  }
  const balance = round(totalCredit - totalPaid);
  return { totalCredit: round(totalCredit), totalPaid: round(totalPaid), balance, nextDue: balance > 0 ? nextDue : null };
}

function withRunning(entries) {
  let run = 0;
  return [...entries].sort((a, b) => new Date(a.date) - new Date(b.date))
    .map((e) => { run = round(run + (e.type === 'credit' ? e.amount : -e.amount)); return { ...e, running: run }; });
}

function dueInfo(d) {
  const days = Math.floor((new Date(d).getTime() - todayUTC()) / DAY);
  if (days < 0) return { days, label: `Overdue by ${-days} day${days === -1 ? '' : 's'}`, cls: 'bg-danger/10 text-danger' };
  if (days === 0) return { days, label: 'Due today', cls: 'bg-warn/15 text-warn' };
  if (days <= 7) return { days, label: `Due in ${days} day${days === 1 ? '' : 's'}`, cls: 'bg-warn/15 text-warn' };
  return { days, label: 'On track', cls: 'bg-brand/10 text-brand' };
}

const fmtINR = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

module.exports = { summarize, withRunning, dueInfo, fmtINR };
