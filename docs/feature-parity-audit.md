# UniPOS v1.0.0 feature-parity audit

Baseline: bd2e3b58661b23b4ba25a57079a5839125cf9993 (dev). Source review; no device or automated execution in this session. Release is not certified.

## Shared implementation
All four templates: setup, grid/list, theme, SKU keyboard scanning, quick-access filters, cart undo, checkout feedback, inventory, sales metrics, SQL-paged Reports/Activity, local backup/reset. Three piece templates share canonical engine; AgriVet remains legacy with existing kilos/sacks/peso formulas. Food-service items use separate SKUs for size/serving and finished-item stock. No modifiers, ingredients, kitchen or electronic payment integrations.

## Findings and dispositions
- P1: Cancellation must not accept a committed request even when pending row is absent. Confirm receipt existence before clearing pending state; clear cancelled cart/tender. Added regression checks.
- P1: Legacy repeated Add could reuse the same selection before React redraw. Use synchronous selection ref; preserve legitimate subsequent taps.
- P2: Align navigation restrictions during active orders; don't let cashier accidentally enter inventory while selling. Apply checkout lock and cart gating.
- P2: Legacy report chart and cards could consume the entire vertical space on landscape; move overview into shared dialog for all templates, preserve SQL paging and data.
- P2: Guard invalid CSV import modes and initial layout at repository boundaries.
- P1 OPEN: Canonical Activity lacks product create/edit/price/archive audit records with durable historical snapshots. Do not encode non-stock events in stock_movements or legacy audit tables. Add a dedicated append-only event model with versioned backup and old-backup migration before claiming full audit parity.
- P1 OPEN: Legacy checkout has an in-process duplicate lock and transaction, but not durable cross-restart request IDs. Keep legacy data/rounding intact; plan a compatible idempotency upgrade separately.
- P2 OPEN: Legacy merged per-add rounding may diverge from validation after many small additions. Test exact legacy rounding boundaries; do not silently switch formulas.
- P2 OPEN: Inventory remains client-paged; full product catalog required for stock reservation and scan. Full CSV export/backup can allocate all historical rows; streaming export is future optimization.
- P2 OPEN: Favorites/feedback are device-local and clear on restore; isolated demo workspace is not implemented.
- P1 VALIDATION: expo-audio lock integrity/install, native runtime, typecheck/tests and physical device/backup restore are unverified.

## Regression gate
Run npm install (refresh expo-audio lock integrity), npm run typecheck, npm test, npm run doctor, npm run bundle:check. New piece-template integration tests exercise create/edit, capability limits, checkout/replay, stock, paginated history and backup/restore; existing AgriVet tests cover legacy calculator/cart and staging. Test the actual four samples on a physical tablet: setup/reset theme, barcode hardware, rapid taps, final-item undo, insufficient payment, restart with pending checkout, navigation, dark/light, long names, 7k+ activity filters and CSV, backup/restore and migration from existing DB. Verify no unintended records lost. Build signed standalone APK only after approval and validation. No main merge, no APK.
