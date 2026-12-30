# UniPOS v1.2.0 — release validation

**Status: v1.2.0 published December 28, 2026.** Owner reported local checks and physical-device testing successful on the development candidate. Exact final command logs, explicit production upgrade results, and the exhaustive per-workflow matrix are not independently captured. Database schema 36; supported JSON backup formats up to 36.

## Publication evidence

- GitHub tag v1.2.0 points to main merge commit `b59b125a3798dd26268af053a961ca44e0ac0e8c` (PR #3).
- EAS build `efb46f8f-d2d4-4a66-86af-4102ce5b223c` finished December 28, 2026, 10:40 PM Philippine time; Android production profile, internal distribution, version 1.2.0 (6), same source revision.
- [Stable GitHub release](https://github.com/dsaldariega/pos-system-platform/releases/tag/v1.2.0) published December 28, 2026, 11:14 PM Philippine time; latest release, not a draft or prerelease.
- Uploaded asset: `UniPOS-v1.2.0.apk`, 102,714,191 bytes. GitHub-reported SHA-256: `0752e8ce8733a295f4b28dcf83e5c7e80d3e2ee7d68a3e522919f2669365820b`. Independent comparison with the EAS binary and signing verification are not recorded.

## Automated gates (owner-reported OK on development candidate; final logs not archived)
Run on the owner’s development machine using Node 22.13+ or Node 24:
```sh
npm install
npm run check
```
This runs typecheck, the full registered test suite, Expo doctor and Android export. Fix every failure on dev; rerun before packaging. Record exact revision and outputs. Do not treat unexecuted test definitions as passing tests.

## Physical-device matrix (owner reports general testing complete; individual results not documented)
| Area | Required checks |
| --- | --- |
| 13 presets | Fresh real setup and sample generation, valid defaults, one checkout, dashboard, inventory, export and backup/restore for each |
| 16 features | Enable dependencies; reject disabling when data exists; restore custom selection; mixed AgriVet/food and retail/service |
| Upgrade | Back up v1.1.0, install v1.2.0 without uninstalling, confirm IDs, stock, invoice history, images, settings, held drafts and verified recovery copy; retain supported legacy upgrade/restore paths |
| Checkout | Pieces, packs, kilo, sack, peso, meter, liter; rapid taps, stale prices, stock reservations, insufficient funds, rollback and replay after interruption |
| Inventory | Variants, barcodes/leading zeros, batch FEFO and expiry, recipes and shared ingredients, production, modifiers, service and serial stock |
| Financial | Full/partial refund, over-refund protection, exchange under/equal/over credit, cash change, deposit checkout and partial returns, liability separate from net sales |
| Warranty | Valid, expired, duplicate and refunded-line claim, replacement unavailable, stock deduction and restore |
| Kitchen | Paid ticket, retry, state progression and restore; review units and refund handling |
| Reports | Gross/refund/net reconciliations across midnight/month-end, date filters, search, pagination, Activity, CSV exports |
| Recovery | Existing and fresh restore, old format conversion, schema 30 selections, images, malformed backup, missing images, identity mismatch, pending orders, reset and snapshot failure |
| Performance | 7k+ transactions, large catalog, repeated cart edits, sample generation, export/restore memory, image loading, queue delays |
| New workflows | PDF receipts and folder export; suppliers, costs and unknown-cost behavior; expenses, register, held orders and stocktaking; regenerated samples; Philippine date/time and row details |
| UX | Tablet and narrow landscape phone, light/dark, all accents, long text, keyboard, dropdowns, modal dismissal and loading states |

## Known release boundaries
Legacy AgriVet records remain read-only after successful cutover; a blocked upgrade retains legacy operation until resolved. Sample is not isolated. No regulated dispensing, camera scanning, mixed-unit CSV, appointments, warranty transfer, multi-device kitchen displays or physical container tracking. Backup/export still uses full-memory processing; compare large-file export and restore limits. No measured speedup claimed.

## Production build and release decision

Build only from the latest main revision using the existing production EAS profile. Confirm app.json reports 1.2.0, Android versionCode 6, and application ID com.dsaldariega.agrivetpos.

```sh
git checkout main
git pull origin main
git log -1 --oneline
npx eas-cli build --platform android --profile production
```

Verify the EAS artifact version, signing and source revision. Exercise update/install without uninstalling on a disposable device and complete the data-integrity checks above. Do not publish an older artifact under the v1.2.0 tag.
