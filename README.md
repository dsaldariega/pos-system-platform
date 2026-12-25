<p align="center"><img src="assets/brand/symbol.png" alt="UniPOS logo" width="88" /></p>

# UniPOS System Platform

**Your business. Your POS.**

Formerly AgriVet POS. Phase 4 introduces single-page business setup and optional create-only bulk catalog import. Phase 3 adds the AgriVet template registry, business categories and manual product creation. Phase 2D extracts reusable cart and checkout coordination into src/features/pos. Phase 2C explicitly scopes operational repository access to the active business. Phase 2B introduces versioned local migrations and persisted business identity; legacy AgriVet installations retain their records. See [architecture notes](docs/architecture.md).

Offline-first POS, inventory, reporting, and audit-log app built with Expo, React Native, TypeScript, and SQLite.

## Run locally

1. Install Node.js 22.13+ and dependencies with `npm install`.
2. Start Expo with `npx expo start`.
3. Run validation with `npm run check`.

## Local database

Fresh installations create an empty, unconfigured SQLite database; no products or operational records are seeded. Fresh installations display a single-page business setup with optional bulk catalog import. Existing legacy databases are migrated to a persisted AgriVet profile after a local recovery snapshot; all existing catalog records are retained. SQLite is the source of truth. Checkout revalidates stock inside a single transaction, records the sale and item snapshots, deducts inventory, and writes audit entries. Product photos are copied to app document storage before their URI is saved.

The default Forest theme follows the UniPOS emerald and mint brand identity. Business themes are customizable, including eight presets and custom colors in light and dark appearance modes. The platform identity stays fixed independently of business branding.

Sack size is product-specific: 20 kg for Cat/Dog Food and 50 kg for Chicken Feeds. Kilo, sack, and peso sales use their corresponding price calculation; peso sales deduct the equivalent kilograms while retaining the entered peso amount. Sack prices are stored independently from per-kilo prices.

Existing databases are upgraded through transactional, versioned additive migrations. A WAL-consistent recovery snapshot is retained alongside the local database before upgrading legacy data. The app does not reset the product catalog, sales, or audit history during schema updates.

## Inventory CSV

The importer supports the supplied prototype template, including:

- `sku`, `name`, `category`, `subcategory`
- `allow_scoop`, `sack_kg`, `sack_price`, `kilo_or_unit_price`
- `stock_base`, `low_threshold`, `batch`, and `expiry`

It also accepts the equivalent app export headers such as `allow_peso_sale`, `price_per_kg`, `stock_qty`, `batch_number`, and `expiry_date`. Rows match existing products by SKU first, then by product name. Imports update matched products without replacing the catalog or removing historical sales. Invalid rows roll back the import; unmatched rows are skipped and included in the import audit summary.

Inventory, sales, and audit logs can be exported as CSV.

## Development

- Keep active development on `dev`; `main` is reserved for stable releases.
- Keep POS operations fully offline; no required backend or login.
- Route database writes through `src/db/repository.ts`.
- Preserve transactional stock validation and audit logging for every relevant change.

### Bulk add products (CSV)

Download the blank CSV template from setup or Inventory, populate one product per row, and save as UTF-8 CSV. Required columns: sku, name, category, price_per_kg, sack_kg, sack_price. Optional columns: subcategory, stock_qty (0), low_stock_threshold (25), allow_peso_sale (true), batch_number, expiry_date (YYYY-MM-DD). Use plain decimal numbers without currency symbols or grouping separators. Prices are independent. Bulk add creates new products only; duplicate names or SKUs reject the entire import. Use the original Import CSV action to update matched existing products. No data is uploaded to a server.

### Currency

UniPOS targets Philippine businesses. All monetary amounts use Philippine pesos (PHP, ₱) automatically. There is no currency selection during setup or in Settings. Existing currency metadata is retained for database and backup compatibility.
