# Shelfwise

Shelfwise tells the owner of a small shop which products will run out before the next delivery, so they can reorder in time.

## Who it is for

Independent shops with one location and up to about 800 products: corner shops, delis, bike shops, pharmacies. The owner usually orders by hand once or twice a week.

## What it does

1. Reads the till's daily sales export (CSV) and the current stock count.
2. Estimates each product's daily sales from the last 28 days, weekdays weighted separately.
3. Shows, for any day up to 14 days ahead, which products will be out of stock by then, with a range (low and high estimate) when sales vary a lot.
4. Writes a reorder list grouped by supplier, as a CSV or a printable page.

With fewer than 7 days of sales history, Shelfwise shows no estimate for that product and says "not enough history".

## Status

Free beta. No prices yet. Access is by request: we read each request and reply by email within 2 working days. We are taking 40 shops in the beta.

## What we do not have yet

No customers to quote, no ratings, no integrations beyond CSV import. Do not claim any.

## Sample data

`data/stock.csv` is a real anonymised export from a deli in the beta: product, supplier, stock today, average daily sales, low and high daily sales estimate, days of history.
