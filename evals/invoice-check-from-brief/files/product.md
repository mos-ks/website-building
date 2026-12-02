# Tallymatch

Tallymatch checks a small restaurant's supplier invoices against what was delivered and the prices agreed, and lists every line where the restaurant is about to pay too much.

## Who it is for

Independent restaurants, cafés and bakeries with one kitchen and 5 to 30 suppliers. The owner or head chef usually checks invoices by hand, if at all.

## What it does

1. Reads supplier invoices (PDF or a photo) and the delivery notes signed at the back door (a photo).
2. Matches each invoice line to the delivery note and to the agreed price list, a CSV the kitchen keeps.
3. Flags three things: a short delivery (more invoiced than delivered), a price above the agreed price, and a line charged twice.
4. Shows, for any tolerance from 0 to 5 percent, which lines are off by more than that and the total in euros. Differences at or below the tolerance are treated as rounding or weight and are not flagged.
5. Writes one claim email per supplier listing its flagged lines, for the owner to check and send.

A line whose item has no agreed price on file is not judged: Tallymatch marks it "no agreed price" and asks for one.

## Status

Early access. Free for the first 2 months, then 24 euros a month per kitchen, no contract. We are onboarding 25 kitchens in early access. People request access with their email; we reply within 3 working days with a slot for a 20 minute setup call.

## What we do not have yet

No customer quotes, no ratings, no accounting integrations (export is CSV only). Handwritten delivery notes are not read reliably yet: Tallymatch shows them to the owner to confirm. Do not claim any of these.

## Sample data

`data/week.csv` is one real anonymised week from a bistro in early access, one row per invoice line: supplier, item, unit, quantity delivered (from the signed delivery note), quantity invoiced, agreed price and invoiced price per unit in euros, invoice number.
