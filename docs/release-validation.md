# UniPOS v1.1.0 candidate — release validation

**Status: source changes and regression definitions prepared. NOT certified, NOT released.** Published version remains v1.0.0. Database schema 31; JSON backup format up to 30. No production merge or APK in this phase.

## Automated gates (all pending)
Run on the owner’s development machine using Node 22.13+ or Node 24:
```sh
npm install
npm run check
```
This runs typecheck, the full registered test suite, Expo doctor and Android export. Fix every failure on dev; rerun before packaging. Record exact revision and outputs. Do not treat unexecuted test definitions as passing tests.

## Physical-device matrix (all pending)
| Area | Required checks |
| --- | --- |
| 13 presets | Fresh real setup and sample generation, valid defaults, one checkout, dashboard, inventory, export and backup/restore for each |
| 16 features | Enable dependencies; reject disabling when data exists; restore custom selection; mixed AgriVet/food and retail/service |
| Upgrade | Back up v1.0.0 AgriVet and retail, install without uninstall, confirm IDs, stock, invoice history, images, settings, preserved legacy history and verified recovery copy; test blocked precision/pending cutover and retry |
| Checkout | Pieces, packs, kilo, sack, peso, meter, liter; rapid taps, stale prices, stock reservations, insufficient funds, rollback and replay after interruption |
| Inventory | Variants, barcodes/leading zeros, batch FEFO and expiry, recipes and shared ingredients, production, modifiers, service and serial stock |
| Financial | Full/partial refund, over-refund protection, exchange under/equal/over credit, cash change, deposit checkout and partial returns, liability separate from net sales |
| Warranty | Valid, expired, duplicate and refunded-line claim, replacement unavailable, stock deduction and restore |
| Kitchen | Paid ticket, retry, state progression and restore; review units and refund handling |
| Reports | Gross/refund/net reconciliations across midnight/month-end, date filters, search, pagination, Activity, CSV exports |
| Recovery | Existing and fresh restore, old format conversion, schema 30 selections, images, malformed backup, missing images, identity mismatch, pending orders, reset and snapshot failure |
| Performance | 7k+ transactions, large catalog, repeated cart edits, sample generation, export/restore memory, image loading, queue delays |
| UX | Tablet and narrow landscape phone, light/dark, all accents, long text, keyboard, dropdowns, modal dismissal and loading states |

## Known release boundaries
Legacy AgriVet records remain read-only after successful cutover; a blocked upgrade retains legacy operation until resolved. Sample is not isolated. No regulated dispensing, camera scanning, mixed-unit CSV, appointments, warranty transfer, multi-device kitchen displays or physical container tracking. Backup/export still uses full-memory processing; compare large-file export and restore limits. No measured speedup claimed.

## Release decision
Do not bump version, merge main, tag, or distribute until all gates pass or the owner explicitly approves a documented exception that does not compromise data integrity. Verify Android package identity and signing, increasing versionCode, in-app notes, README and changelog, then build signed APK and exercise update/install on device. No production actions in Phase 11.
