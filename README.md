# AgriVet POS

Offline-first POS, inventory, reports, and audit-log app built with Expo, React Native, TypeScript, and SQLite.

Install dependencies with npm install, then run npx expo start. Run npm run typecheck for static validation.

The first launch creates the local schema and seeds 60 products with zero stock. Checkout revalidates stock inside one SQLite transaction, records the sale and line items, deducts stock, and writes audit entries. Inventory CSV import accepts name and stock_qty columns (aliases product/item and stock/quantity/qty/kg are accepted); price_per_kg or price is optional.

main is reserved for stable releases. dev is the active development branch.