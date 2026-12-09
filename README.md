# AgriVet POS

Offline-first POS, inventory, reporting, and audit-log app built with Expo, React Native, TypeScript, and SQLite.

## Run locally
1. Install Node.js 22.13+ and dependencies with `npm install`.
2. Start Expo with `npx expo start`.
3. Run validation with `npm run check`.

## Local database
The first launch creates the SQLite schema and seeds exactly 60 products (16 Cat Food, 13 Dog Food, 31 Chicken Feeds), each with 0.00 kg stock. SQLite is the source of truth. Checkout revalidates stock inside a single transaction, records sale and sale-item rows, deducts inventory, and writes audit entries. Product photos are copied to app document storage before their URI is saved. Sack conversion is product-specific: 20 kg for Cat/Dog Food and 50 kg for Chicken Feeds, matching the supplied inventory template.

## CSV
Inventory import accepts the supplied sample schema, including `name`, `stock_base`, and `kilo_or_unit_price`. It also accepts simplified headers such as `name,stock_qty,price_per_kg`. Inventory, sales, and audit logs can be exported as CSV.

## Development
`main` is reserved for stable releases; active development happens on `dev`.
