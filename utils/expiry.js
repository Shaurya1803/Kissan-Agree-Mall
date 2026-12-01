const DAY = 86400000;
const SOON_DAYS = 30; // "near expiry" window

function todayUTC() {
  const n = new Date();
  return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
}
// expiry dates are stored as UTC midnight of the chosen day; a batch is sellable through its expiry date
const isExpired = (d) => new Date(d).getTime() < todayUTC();

function expiryInfo(d) {
  const days = Math.floor((new Date(d).getTime() - todayUTC()) / DAY);
  if (days < 0) return { days, label: 'Expired', cls: 'bg-danger/10 text-danger' };
  if (days <= SOON_DAYS) return { days, label: days === 0 ? 'Expires today' : `Expires in ${days} day${days === 1 ? '' : 's'}`, cls: 'bg-warn/15 text-warn' };
  return { days, label: 'Fresh', cls: 'bg-brand/10 text-brand' };
}

const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const toInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

module.exports = { isExpired, expiryInfo, fmtDate, toInput, SOON_DAYS };
