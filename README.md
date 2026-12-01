# Krishi Shop: billing, stock and credit ledger

## Run
1. Install Node 18+ and MongoDB (local or Atlas)
2. `npm install`
3. `cp .env.example .env` and set MONGO_URI if needed
4. `npm run seed` (optional sample data), then `npm run dev`
5. Open http://localhost:3000

## Built so far
- [x] Step 1: Products and batches (batch number, expiry, quantity), search and filter, near-expiry and expired flags
- [x] Step 2: Farmers and credit (udhaar) ledger: balance, FIFO payment settling, next due date, overdue flags
- [x] Step 3: Billing: cash or credit, stock taken from the earliest-expiring batch, expired stock blocked, credit bills post to the farmer's ledger, cancel bill restores stock, bilingual printable bill
- [x] Step 4: Dashboard (sales, profit, stock and udhaar alerts), expenses, and reports (monthly sales and profit, season-wise top products)

## Set your shop details
Edit `SHOP_NAME`, `SHOP_ADDRESS` and `SHOP_PHONE` in `.env`. They appear in the nav and on every printed bill.

## Notes
- Profit = bill totals minus batch cost prices (cost of goods) minus expenses. Enter a cost price on each batch for accurate profit.
- MongoDB without a replica set has no transactions, so stock is deducted with guarded updates and restored if a bill fails midway.
