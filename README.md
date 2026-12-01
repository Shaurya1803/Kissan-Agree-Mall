# Krishi Shop: billing, stock and credit ledger


## Built so far
 Products and batches (batch number, expiry, quantity), search and filter, near-expiry and expired flags
 Farmers and credit (udhaar) ledger: balance, FIFO payment settling, next due date, overdue flags
 Billing: cash or credit, stock taken from the earliest-expiring batch, expired stock blocked, credit bills post to the farmer's ledger, cancel bill restores stock, bilingual printable   bill
 Dashboard (sales, profit, stock and udhaar alerts), expenses, and reports (monthly sales and profit, season-wise top products)



## Notes
- Profit = bill totals minus batch cost prices (cost of goods) minus expenses. Enter a cost price on each batch for accurate profit.
- MongoDB without a replica set has no transactions, so stock is deducted with guarded updates and restored if a bill fails midway.
