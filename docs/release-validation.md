# UniPOS 1.0.0 release gates

Status: release candidate; APK not built, universal AgriVet activation disabled.

## Local checks (Node 22.13+ or Node 24)
Run from dev after npm install:
- npm run typecheck
- npm test
- npm run doctor
- npm run bundle:check

## Device checks
1. Install over an existing AgriVet test APK without uninstalling. Export a backup first. Verify business identity, historical invoices, stock, images and settings.
2. Sell by kilo, sack and peso; confirm exact totals, change and stock.
3. On a separate test installation or after backed-up reset, configure Retail. Test single-piece rapid taps, packs, stock reservations, exact cash and pending checkout recovery.
4. Import and export CSV; reject duplicate or missing SKUs, invalid stock and partial imports.
5. Check dashboard and report totals, transaction details, activity, dates and exports.
6. Test backup and restore with images, same-business mismatch rejection, reset and fresh restore.
7. Test landscape on tablet and smaller phone, light/dark, both layouts, modals, offline restart.
8. Verify Settings > About UniPOS > What's new.
9. Only after successful checks: eas build --platform android --profile preview. Validate installation and update behavior on the resulting APK.

## Release scope
Legacy AgriVet and universal Retail are the proposed initial release scope. Universal AgriVet activation is not enabled: remaining aggregate cart behavior, disabled sack metadata and new metadata audit logging are follow-up gates. Do not mark as released until checks pass. Sample business is not isolated; reset with backup is required before real setup.

## UI and sample history refinements
Check rounded corners, anchored dropdown placement, outside dismissal (except during protected writes), and contrast in all eight presets. Fresh AgriVet sample setup now creates 80 synthetic products and 730 days of simulated sales and stock replenishment in its existing sample-only business transaction. Existing sample databases are not automatically reseeded. This is not an isolated Demo Space. Validate generation time and large history scrolling on device. Distribution target: GitHub Releases APK, not Play Store.

General Template (existing general-retail ID) is now the first/default template. Sample setup supports both General and AgriVet, with 80 products and 730 days of synthetic history. Milk Tea & Coffee and Restaurant & Quick Service remain Coming soon until their distinct capabilities are implemented. General sample generation is transactional, restricted to a new sample business, and uses canonical piece stock movements. Test both samples, backup/restore and performance. No isolated Demo Space yet.

## Food-service template preview
Milk Tea & Coffee and Restaurant & Quick Service are selectable using the shared canonical piece engine, distinct immutable template IDs, category sets and 80-product sample menus with 730 days of transactions. Menu sizes are independent SKUs with finished-item stock, not shared ingredient inventory. No modifiers, recipe deduction, kitchen tickets or order types are available yet. Schema 9 widens the profile constraint using the existing snapshot-backed migration. Backup payload format remains v8; new template backups require this or newer app versions. Test fresh and existing installs, each sample, checkout, CSV and backup/restore before release. No APK built.

## Current order usability
Universal POS has a dedicated order component, roomy cards with unit price and line total, stock-aware step controls (piece/pack 1, kilo 0.25 kg, sack 1, peso PHP10), a tablet panel and compact phone summary with order dialog. Checkout is a dedicated cash dialog with exact cash, quick tender and live change; durable pending request logic remains unchanged. Legacy AgriVet cart receives matching styling. Weight quotes remain independent to preserve original rounding; no aggregate weight merge. Verify rapid taps, shared stock, clearing, outside dismissal, recovery and payment on devices. Tests added but not run.

## Shared dashboard standard
All four templates use the same sales summary cards, comparison percentage function, stock health warning panel and searchable recent sales table. The daily comparison uses yesterday's total, monthly comparison uses the complete previous calendar month (not month-to-date parity); no percentage is invented when baseline is zero. Canonical history carries source-qualified keys and item summaries, and dashboard table date/time displays device-local time. Category chart uses the visible theme accent. Future generic POS features should be implemented for both engines or via shared components; specialized selling and inventory rules remain template-specific. Other screens still require parity review. Tests added, not executed.

## Shared table pagination
DataTable now renders 20 records by default with selectable 10/20/30 page sizes, first/previous/next/last navigation and visible range/total. Search, sort and filters reset to the first page; shrinking results clamp invalid pages. Inventory, Reports and Activity in both engines inherit this, replacing the former 100-row canonical report pager. Dashboard previews retain their eight-record cap without pagination. Exports and aggregate totals remain independent of the visible page. This bounds mounted table rows, not SQLite query results: full history still loads into JS for search/export; query-side pagination is a separate optimization if loading is still slow. Tests added, not run.

## Cashier-first visual standard
Shared sizing tokens: 12sp secondary, 14sp body, 16sp emphasis, 19sp catalog price, 48dp standard control target. Product cards are 166/180dp at normal font scale with compact optional thumbnails and explicit stock text; columns are calculated from usable catalog width, not total screen width. Sidebar is 100dp with 13sp labels and visible selected outline. Dashboard summary cards are compact with larger values, tables use larger typography, widened columns and 54dp minimum rows. Legacy cart now shows remaining stock and confirms clearing. Existing calculations, data, schema and pagination unchanged. Validate long names/prices, larger system font sizes, Android landscape tablets and phones, touch accuracy, dark mode/custom presets and narrow table toolbars. No physical-device validation or tests performed.

Follow-up: measured catalog column widths keep incomplete final rows from stretching; setup confirmation and legacy close buttons use full touch targets. Supporting setup, product and appearance text increased. Verify with font scaling and device rotation/reflow.
Product grid: a left-aligned 56/64dp image strip with contain scaling preserves the complete product photo, while the right column retains category, name, stock and price hierarchy. Products without photos use the full text width. Existing 166/180dp card heights are retained; measured grid width targets a 212dp minimum tile so the image does not squeeze the price. Fewer columns on narrow devices are intentional. Verify photos, long product names, dual prices, incomplete final rows and accessibility font scaling.

## Cart removal undo
Both engines support a single undo of the latest line removal, including decrement-to-zero. An inline Undo notice appears in the tablet order panel and compact order views, including an empty order. Restore the exact prior line array only while the current cart is still the recorded post-removal array. Other cart mutations, clear order, payment opening, navigation away, catalog refresh and business/settings transitions invalidate the snapshot. No saved transactions are reversed; no schema changes. Test rapid taps, last item, different sale modes, subsequent edits, payment, navigation and reset. Tests added; not run here.

## SKU / keyboard barcode scanning
All templates use the shared POS search. Enter an exact SKU and submit, or tap Scan to focus without the Android software keyboard. Use a Bluetooth/USB HID keyboard scanner configured to append Enter. Existing SKU is the scanned identifier; keep leading zeroes and do not assign multiple products the same code. Exact unique matches search the entire active business catalog regardless of category; partial or ambiguous codes never add an item. A single-option piece product adds one using the normal stock-aware cart path; AgriVet/multi-option products open the existing selling dialog. Search clears on success, scan mode remains active for consecutive direct additions, and modal/checkout states disable scanning. No camera scanner, separate barcode column, multiple aliases or hardware certification. No schema/dependencies added. Test with scanner, leading-zero strings, repeated scans, invalid codes, insufficient stock, category filters, keyboard and checkout. Regression tests added, not executed.

## POS quick access
All active templates share Show → All products / Recently sold / Favorites / Manage favorites. Recent results use only the latest 100 committed sales of the active engine, up to 24 unique active products, most recent first. Search/category filters still apply; barcode exact lookup still searches the whole catalog. Favorite changes are explicit in a separate searchable dialog, never add to an order. SQLite schema 10 adds a business/engine-scoped pos_favorites table; v9 migration is additive and snapshot-backed. Favorites are device-local shortcuts intentionally excluded from existing backup formats, cleared on restore/reset, and not carried across engine cutover. No financial records, dependency or backup payload changes. Check fresh/upgrade, checkout refresh, favorites persistence, filters, archived products, modal/scan interaction, restore/reset. Regression tests added, not executed here.

## Optional checkout feedback
Settings → Checkout feedback offers independent sound and vibration toggles, both off by default, and a preview of enabled channels. Shared post-commit notification runs only after checkout confirmation, independently of catalog refresh and without awaiting it in the sale path. Audio uses SDK 58 expo-audio with an original bundled short WAV, lazy native loading, player release and no recording/background permissions. React Native Vibration uses the device capability. Schema 11 adds local preferences, with snapshot-backed migration; backup payload unchanged and preferences clear on restore/reset. Verify npm installation/lockfile, Expo Go SDK compatibility or rebuild development APK, preview, repeated success, failed checkout, silent mode and hardware without vibration. Registry access was unavailable during authoring: package lock contains the verified SDK-matched version/resolved URL and peer metadata but needs npm install to refresh the new tarball integrity. Tests added but not run.
## SQLite history pagination (schema 12)
Both engines browse Sales and Activity using a shared SQL count/filtered-total query and LIMIT/OFFSET (10/20/30; default 20). Search and date/action filters are parameterized, input debounce cancels stale UI updates, and stable source/date/id ordering supports merged historical/canonical records. Dashboard queries use aggregate metrics and a maximum eight sales, with no misleading partial-history search on the preview. Legacy POS startup no longer loads all sales or activity; its existing aggregate metrics remain. Transaction detail is now available for legacy sales too. Legacy Reports preserves summary cards and category sales; activity summary is consolidated into count labels. Explicit CSV exports include all matching records and item summaries/original legacy activity fields (shared CSV headings differ from previous legacy-only exports). Full-history export and backups still allocate complete records; active product catalog remains loaded for checkout and Inventory uses existing client-side pagination. Indexes are additive with recovery snapshot before migration. Regression tests added, not executed. Verify all templates, 7k+ records, filters and page clamping, local date boundaries, totals, exports, back navigation and narrow landscape layout.

## Final parity source audit
See docs/feature-parity-audit.md. Checkout cancellation, legacy selection re-entry, order navigation and landscape report overview were refined; no schema change. Cross-template integration tests and recovery cases added; execution and open gaps are release gates.


## Catalog activity parity
Schema 13 adds catalog_activity, indexed by business and date; snapshot-backed additive migration. Setup, manual creation/edit, CSV add/update, and repository archive record historical product name and human-readable before/after changed metadata and selling options. No-op edits do not create events. Stock movements remain separate and unchanged. A failed write rolls back its events. Activity pagination, action/search filters, full CSV and backup preview include events. Universal backups now use schema 13 with required validated catalogActivity; older supported backups restore with no catalog events, legacy format unchanged. Reset and restore remove/replace events in the same transaction. No history backfill. Existing movement names still reflect the current product name; historical catalog event names are snapshots. Test upgrade, edit, price-only, combined edit, CSV rollback, older backup restore and reset. Tests added but not run.

Activity rows keep two-line value previews; View opens full previous/new values in a scrollable, dismissible detail dialog. Regression coverage also restores a previous schema-8 backup over the same business and confirms stock/sales remain while missing historical events are not fabricated.


## Legacy checkout recovery
Schema 14 adds local legacy receipt markers. AgriVet persists the exact cart and tender in the existing pending table before writing a sale. The receipt marker commits in the same transaction as sale, items, stock and audit. Retry verifies identical payload and returns the saved invoice before checking current stock. Restart loads pending payment; cancellation checks that no receipt exists. Existing backup/reset pending guard applies; resolved receipt markers are device-local and cleared on restore/reset (backup payload unchanged). Validate interruption before/after commit, retry, cancellation, migration and stock/price validation on device. No financial formulas changed. Tests not executed.

## Legacy quote reconciliation
New legacy cart lines retain original per-add inputs, including each kilo/sack/peso quote. Checkout replays the existing calculator solely for validation and verifies exact accumulated cents and weight before writing; quantity adjustment still recalculates the aggregate as before. Pending payloads remain compatible; older pending lines without quote inputs use the previous tolerance. No database schema, stored-sale or financial formula changes. Regression cases cover repeated fractional kilo, peso and sack additions, price/weight tampering, adjustments and older carts. Corrected an asynchronous inventory rejection assertion. Tests not run.

## Final regression source pass
Sample generators now use local calendar days and opening activity at local midnight; existing sample histories are not rewritten. Restore stages images in a unique directory while holding the common write queue; reset recovery names include a SQLite-generated random token. Legacy inventory/catalog mutations now reject unresolved checkout at repository boundaries. Corrected older-schema fixture cleanup and added chronology coverage. Release checklist updated to schema 14 and GitHub APK delivery. Full typecheck/tests/Expo build not run (network unavailable in working container); device and dependency validation remain gates. No new dependencies or schema changes.

## Sample and header polish
Setup uses Generate sample / Generating sample…; sidebar omits duplicated business title while retaining an optional uploaded logo. Both POS engines reserve the left thumbnail area in grid and list views, prioritize uploaded photos, and fall back to bundled category illustrations for sample businesses or a neutral placeholder for real products. Assets are offline and presentation-only, so existing samples benefit immediately and database image fields, backup contents, and card heights remain unchanged. Settings, Appearance and light/dark switching share icon-only 48dp header actions with accessible names and theme-aware tint. No dependency changes. Check both modes, photos, missing files, header actions and narrow landscape cards. Tests not executed for this UI patch.


## Report terminology cleanup
The shared Activity table no longer displays the internal Source column. Sales and Activity CSV exports omit the engine source field; invoice/reference, dates, amounts and activity details are retained. Internal source-qualified row keys, transaction-detail routing, SQLite schema and JSON backup compatibility remain unchanged. Applies to all business templates and existing/sample records. Verify both CSV headers and row widths, activity details and sales details before rebuilding the release APK. No runtime tests executed for this patch.

## Approved UniPOS branding
See [brand identity](brand-identity.md). Shared fixed branding, precise bundled marks and native icon/splash configuration added; default Forest palette aligned, all other preset/custom settings retained. No database or dependency changes. Verify native launcher/splash on rebuilt standalone APK and existing business logos; runtime checks not executed in this branding pass.

## Logo spacing and alignment refinement
Rebuilt the shared mark with centered equal margins and consistent layer spacing, regenerated all native artwork, and corrected horizontal/centered lockups, explicit typography line heights, custom-theme contrast fallback and sidebar logo sizing. Generated mark and launcher artwork inspected; native app screenshots and full regression remain pending. No APK built or main merged.

## Branded production APK (versionCode 4)
Approved soft dark artwork applied without changing geometry. Android versionCode increased to 4; public version remains 1.0.0. Existing production APK profile and identifiers retained. Full regression and physical-device validation of this branding revision remain pending.
