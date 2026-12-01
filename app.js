require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const methodOverride = require('method-override');
const { expiryInfo, fmtDate } = require('./utils/expiry');
const { dueInfo, fmtINR } = require('./utils/ledger');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));

// helpers available in every EJS view
app.locals.expiryInfo = expiryInfo;
app.locals.fmtDate = fmtDate;
app.locals.dueInfo = dueInfo;
app.locals.fmtINR = fmtINR;
app.locals.shop = { name: process.env.SHOP_NAME || 'Krishi Shop', address: process.env.SHOP_ADDRESS || '', phone: process.env.SHOP_PHONE || '' };
app.use((req, res, next) => { res.locals.currentPath = req.path; next(); });

app.use('/', require('./routes/home'));
app.use('/products', require('./routes/products'));
app.use('/farmers', require('./routes/farmers'));
app.use('/bills', require('./routes/bills'));
app.use('/expenses', require('./routes/expenses'));

app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).render('error', { status, message: status === 500 ? 'Something went wrong on our side.' : err.message });
});

const PORT = process.env.PORT || 3000;
mongoose
  .connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/krishi_shop')
  .then(() => app.listen(PORT, () => console.log(`Krishi Shop running on http://localhost:${PORT}`)))
  .catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
