# Universal POS architecture decision

> **Current development architecture (v1.2.1 candidate):** All 13 presets use the Universal POS Engine. The original operational host, controllers, write repositories and fallback have been retired on dev. Original-format data migration, historical reporting and recovery of previously persisted checkouts remain supported. The sections below are historical implementation notes, not current engine-selection instructions. See [Phase 13 retirement review](phase-13-v1.2.1-engine-retirement.md). The published APK remains v1.2.0 pending acceptance.


Accepted direction: one offline-first application, shared transactional core, capability-driven templates, independent layout and appearance. PHP only; money in integer centavos; inventory in integer base units (pieces or grams). Selling options hold independent prices and stock conversion. Value-based AgriVet sales retain the entered amount. Future recipe consumption needs explicit ingredient units and conversion; no recipe feature is enabled.

## First increment
- Pure shared selling quotes, totals and change. Retail prototype delegates to these functions.
- Stock movement validation and planned capability definitions.
- AgriVet remains on the existing operational path. No migration or rewrite of historical values yet. BigInt intermediate arithmetic protects against multiplication overflow; runtime compatibility must be checked.
- Fractional quantities use scaled integers. New quote rounding is half-up; preserve existing historical amounts and compare legacy calculation behavior before activating any adapter.

## Persistence and cutover gates
1. Inspect legacy precision and history before migration. Do not silently round incompatible legacy records. Snapshot and validate counts, ownership, totals and stock. Preserve existing IDs and backups.
2. Add canonical products/sellable options, movement ledger and immutable transaction snapshots with business-scoped relationships. Opening movements represent balances at cutover, not invented historical restocks. Use one atomic write for sale, stock and movements, with unique business-scoped checkout request ID.
3. Use explicit template adapters and one checkout orchestration path. Avoid two writable sources of truth. Do not activate Retail until storage, reports, CSV, reset and backup compatibility pass.
4. Demo isolation: prefer separate local database for disposable demo workspaces; never include demo data in real backups. Confirm architecture after provider lifecycle and native database switching are tested.
5. Preserve legacy app identifiers, offline operation, PHP, and existing AgriVet behavior. No hosted DB or mandatory login.

## Phase 9A.3 staged schema
Database version 3 adds five empty canonical tables, with scoped product and sale relationships, integer checks, independent selling options, movement records and unique checkout request IDs. Legacy stock and historical money are untouched; no backfill, dual-write, or active canonical checkout yet. Existing backup JSON remains schemaVersion 2 because its format is unchanged; export, restore and reset explicitly refuse nonempty canonical tables until their versioned backup support is implemented. This is a safety gate, not production-ready Retail persistence. Next implement precision audit and explicit cutover, canonical transactional writer, immutable snapshots, stock movement reconciliation and complete backup support before enabling a new template.

## Phase 9A.3B: transactional writer and preflight
Added a read-only legacy precision audit and a staged canonical checkout factory. It expects an exclusively owned SQLite connection, serializes calls, uses BEGIN IMMEDIATE and re-reads price and cumulative stock before committing sale, snapshots and movements. Repeated request IDs return the existing receipt; tender mismatch is rejected. Full payload identity and durable client request retention remain required before activation. Value selling is deliberately blocked until per-product eligibility is modeled. No production route calls the writer. No backfill or backup format change yet; legacy backup/reset guards remain. Native execution and rollback must be verified before activation.

## Phase 9A.3C first increment
SchemaVersion 3 JSON export includes canonical tables when populated; empty canonical databases still export compatible version 2. Validation checks ownership, unique identities, stock movement reconciliation from opening balances and sale line totals. Canonical restore and reset remain blocked pending operational cutover; exporting is not a promise that a legacy-only client can restore canonical data. Catalog conversion preview converts exact prices and weights, preserves independent positive selling prices, creates opening movements only for nonzero balances, and never writes to SQLite. Zero-price options are omitted. Product metadata, peso eligibility, historical reports, and legacy precision exceptions require further work before cutover. No legacy sales are rewritten.

## Phase 9A.3D increment
Schema v4 adds product metadata, explicit value-sale eligibility and full ordered checkout request payload. Replays compare the original payload rather than tender alone. Prior staged request rows without payload cannot be replayed. Canonical backups export v4 metadata and normalize older v3 backups; legacy-only exports remain v2. Existing restore/reset guards remain until operational cutover. Onboarding is a guided flow with a separate recovery/demo entry and persistent footer; each page may scroll on short displays. No live canonical conversion or checkout activation yet.

## Phase 9A.3E: staged persistence
Canonical catalog conversion and backup replacement now have transactional persistence helpers for an exclusively owned staging connection. Both validate ownership and reconciliation; failure rolls back. Existing legacy data is not rewritten. These functions must not be connected to the live database until the engine selection and legacy write guards are implemented. Image-file remapping, actual app recovery integration, historical report union, durable client checkout request retention and cutover activation remain pending. The current live reset/restore guards are retained. Tests use isolated in-memory SQLite.

## Phase 9A.3F: explicit engine boundary
Schema v5 defaults all profiles to legacy. Database triggers reject legacy product/sale/item/activity inserts, updates and deletes once a profile explicitly selects universal. The current legacy UI and recovery paths refuse universal profiles. The canonical catalog read adapter returns unit-aware products and selling options scoped to the active universal profile. No production operation selects universal yet. The next milestone must wire shared UI and canonical writes, history, recovery, and request retention before providing an activation path. Engine selection is not a user-facing setting.

## Phase 9A.4 first operational UI increment
The active AgriVet POS grid/list now uses common presentation components with a legacy display adapter. A canonical adapter supplies the same presentation model for pieces or grams, with independent option labels. Legacy stock and checkout calculations are unchanged. The canonical cart builds unit-aware quotes and checkout request lines, preserving per-line rounding; it is not connected to production checkout yet. Next connect the canonical screen/controller, inventory writes, historical reports, recovery and Retail onboarding. No template activation or schema change in this increment.

## Phase 9A.4B increment
Added engine-gated canonical product creation with selling options, transactional opening stock/restock/adjustment/damage movements, zero-stock archival, and a reusable selling-option dialog with exact scaled input. Existing screens are not yet switched. Product editing, shared session coordination, durable checkout request storage, reports and recovery remain required before Retail activation. The dialog is staged and should be mounted by product ID to reset its local form when selection changes.

## Operational UI increment
Added a staged canonical session with shared queue, product edit preserving inventory and historical snapshots, Retail product dialog, and combined POS/inventory screen with grid/list, search, selling-option selection, payment and retry. Host must supply a dedicated connection and durable request ID lifecycle. The screen is not routed from production onboarding; activation still requires recovery/reset, durable pending request storage, adjustments UI, report/dashboard integration, template routing and device testing. A pending request freezes cart changes until confirmed; durable recovery across process death is not implemented. Existing AgriVet screens remain unchanged.

## Durable checkout recovery
Schema v6 adds one pending checkout per business. The staged canonical screen saves the exact request before checkout and resolves it only after receipt confirmation. Reopening a session loads the pending request, and retries use the original ID. Explicit cancellation is permitted only if no matching committed sale exists. No operational activation yet; recovery/reset must reject or safely handle unresolved requests before Retail becomes selectable. Host must still provide a dedicated connection and unique request IDs.

## Canonical reporting and stock controls
Staged Retail inventory now uses the common DataTable and stock adjustment dialog. Reports aggregate legacy and canonical sales without modifying source history; current stock movement activity uses canonical ledger records. Reports use local-day boundaries from UTC SQLite timestamps. Legacy non-sale activity, report CSV exports, and recovery/reset routing are not yet integrated. Retail remains gated.

## Universal recovery core
Backup format 6 explicitly identifies the universal operational engine, including empty businesses. The common recovery core preserves canonical and legacy history, validates stock ledger, remaps images, blocks unresolved checkouts, and supports transactional replacement/reset. Legacy backup formats remain accepted; staged v4 canonical data without an engine marker cannot be restored automatically. Reset now snapshots and deletes under one serialized transaction. Universal restore remains gated in the production wrapper until Retail routing and profile schema activation are complete. The canonical host must share the same serialization boundary with recovery operations. Tests added, not executed.

## Retail activation (development)
Schema 7 widens the profile template constraint with a startup snapshot. General Retail is selectable for real setup, including optional piece-based CSV import, and routes to the canonical host using the shared live write queue. Retail settings support backup/restore/reset and appearance. AgriVet remains on its original engine. Demo Retail, inventory CSV updates, pack configuration UI, full dashboard parity, and device verification remain pending. This is an untested development increment.

## Phase 9B.1 — capability consolidation
Capability profiles now distinguish available features, planned features and the operational engine. The operational registry derives its capability metadata from that source, while the planning projection remains backward compatible. Business startup validates template/engine compatibility through the registry. Current Retail piece selling is enabled; pack configuration, variants, barcode and expiry support remain planned. AgriVet remains legacy until its migration and validation are complete. No schema changes or automatic data conversion in this increment.

## Phase 9B.2 — Retail selling options
Retail products now expose piece price, optional pack/box options (up to ten), subcategory and image selection. Pack size and independent price use the existing selling-options schema and shared stock in pieces. Retail writers validate supported units and options; pending checkout blocks inventory writes. New checkout requests can snapshot the option conversion as well as price while old request payloads remain compatible. AgriVet remains unchanged. Retail CSV still imports piece prices only; pack CSV and cross-template product editor remain future work.

## Phase 9B.3 — shared navigation and screen layout
Both engines now use OperationalNavigation for the landscape sidebar and compact bottom navigation, including common tab labels and business identity. Retail gains a Dashboard with actual sales totals, low stock and recent sales, a shared inventory TablePanel, and a header mode toggle. Retail's pending-checkout navigation guard remains intact. Legacy operational screens and calculations stay unchanged. Full reporting parity, category analytics, and unified checkout workflow remain subsequent phases. Device testing remains pending.

## Phase 9B.4 — smart selection and quantity controls
Single-option whole-piece products add directly to the cart. Products with multiple options or weight/value requirements keep the selection dialog. Identical whole-piece quotes merge exactly, while weight/value rounding remains unchanged. Cart controls use a synchronous ref to avoid lost rapid taps, enforce shared inventory reservations, offer clear-order confirmation and exact cash, and preserve pending checkout guards. Product cards display available stock after cart reservations. Legacy AgriVet remains unchanged. Device and regression validation pending.

## Phase 9B.5A — Retail catalog and reporting parity
Retail gains category and sort controls, inventory stock status filtering, template download, atomic bulk add/update by SKU, preview and CSV export. Update stock counts must be explicit; pack options and image references are preserved. CSV is not a full backup. Dashboard adds yesterday and previous-month comparisons. Category sales snapshots, detailed reports/export parity and migration validation remain pending. Tests added, not run.

## Phase 9B.5B — Reporting parity
Schema 8 adds nullable category snapshots to canonical sale lines. Checkout captures the current category on new sales; old sales without a snapshot are explicitly unclassified rather than reclassified. Backup format 8 preserves snapshots; older formats normalize missing snapshots to null. Retail dashboard category analytics, date range, movement filters, transaction details, pagination and filtered CSV sharing are connected. Report dates are local-day filters; stored UTC times are labeled. Legacy non-sale audit records are not yet merged, and reports still load data in memory. No physical or automated checks executed.

## Phase 9B.6A — AgriVet cutover rehearsal
Read-only preflight checks ownership, precision, integrity, existing canonical rows, pending checkout and product eligibility. A staging-only rehearsal requires a recovery snapshot, inserts the converted catalog within an exclusive transaction, reconciles identities, metadata, prices and stock, and deliberately rolls back. No engine switch is exposed. Remaining gates: compare legacy floating-point rounding with canonical integer rounding (including half-cent boundaries and fractional sacks); complete AgriVet editor, CSV, stock and activity parity; enable universal AgriVet recovery and host only after validation. Tests added but not executed.

## Phase 9B.6B — AgriVet selling calculation compatibility
Legacy JavaScript decimal rounding can differ from integer half-up rounding at half-cent and half-gram boundaries. AgriVet canonical quotes now reuse calculateSale for supported kilo, sack and peso inputs, then convert outputs to integer grams and centavos. Retail remains on exact integer ratios. Both canonical cart and checkout use this compatibility adapter; gram stock is currently exclusive to AgriVet in the operational design. Repeated weight quotes remain separate to preserve per-add rounding. Legacy aggregate-line quantity adjustment semantics and inputs beyond three weight decimals or two peso decimals are not yet replicated. Existing engine selection and backup format are unchanged; no migration enabled. Regression matrix and checkout tests added, not executed.

## Phase 9B.6C — capability-driven product editor
The canonical editor now exposes AgriVet kilo/sack prices, gram-backed stock and optional peso selling, batch and expiry metadata; Retail retains piece/pack options. Inventory writes validate template-specific selling options and preserve unspecified metadata. Existing stock is not overwritten by editing product details. No schema change or live engine activation. AgriVet legacy UI, CSV and backup activation remain pending. Tests added, not executed.

## Phase 9B.6D — AgriVet inventory and historical activity
Canonical AgriVet CSV reuses legacy headers, validates exact gram and centavo precision and requires explicit stock counts and peso flags on update. Bulk add/update is atomic by SKU, preserves images, applies metadata and independent kilo/sack prices, and records stock differences in the ledger. CSV exports kilograms and PHP; a disabled sack option exports a default 50kg size with zero price, since no disabled-option size is stored. The universal inventory table shows batch and expiry for AgriVet. Activity combines original legacy audit text with canonical movement records, distinguishing sources without inventing numeric balances for historic events. Product metadata change auditing for new canonical edits and disabled sack size preservation remain open. Live AgriVet activation is not enabled; tests added, not executed.

## Phase 9B.6E — recovery compatibility preparation
Universal backup validation now enforces template-specific stock and option rules. Recovery checks identity, engine, pending checkout and image mappings before replacement, verifies restored row counts, database integrity and canonical ledger reconciliation within the transaction. Tests cover mixed AgriVet historical and canonical records, image remapping, replay and cross-engine rejection. Existing legacy and older universal formats remain accepted when compatible. Same-business cross-engine restore remains prohibited; restoring a universal AgriVet backup through the live app remains gated until its host is activated. Tests added but not executed. No schema change.

## Phase 9B.6F — controlled activation preparation and release candidate
The explicit transactional cutover function requires UPGRADE POS confirmation and a snapshot callback; it reconciles the catalog before switching engine identity. The provider can route by persisted engine and the recovery guard uses a release gate. ENABLE_AGRIVET_UPGRADE remains false, and there is no live activation button: existing businesses must not switch until regression and physical-device validation are complete. Version 1.0.0 was already set in app.json and package.json. Added Settings changelog, CHANGELOG.md and EAS internal APK preview profile. No APK built. Outstanding gates include legacy cart adjustment parity, disabled sack size metadata, new metadata activity logging, typecheck/tests and physical device checks. Do not publish until resolved.

## Phase 9B.7A — Release stabilization
Reviewed integration paths and fixed Retail pending-checkout test template mismatch, guarded layout and navigation changes, prevented repeated dialog add, corrected backup preview counts and limited update CSV parsing. Added release validation checklist. No runtime checks or APK build executed; upgrade gate remains false. Remaining universal AgriVet parity work is not a release blocker for the proposed legacy AgriVet + Retail scope, but must be resolved before enabling cutover.


## v1.1.0 Phase 2 — Fresh universal setup (development)

All four current templates now declare the universal engine for new business setup. Catalog input adapters normalize piece and AgriVet products into the same canonical draft contract. Real and sample businesses use the same transaction-owned creation writer, with canonical opening stock and catalog activity. Synthetic sample history uses canonical sales, snapshots and movement records, including AgriVet weight and value quotes.

Existing v1.0.0 AgriVet businesses remain on their original data path until the separately verified migration and retirement phase. No existing records are converted or deleted by fresh setup. The production release and version are unchanged. Native device validation and the automated regression gate are still required. Future templates are not enabled by this change.


## v1.1.0 Phase 3A — Upgrade and backup compatibility (development)

Startup attempts a validated AgriVet catalog cutover before mounting the operational host. A standalone SQLite recovery copy is created and checked before activation. The existing historical products, sales and activity tables are preserved as read-only history, not copied as duplicate sales. New transactions and stock movements use only the universal engine. Older backup imports normalize to the universal format for fresh or already-universal targets. If a pending checkout, incompatible precision, or failed snapshot prevents migration, the original operational path remains available with a visible upgrade warning so the user can recover and restart. This is a temporary compatibility fallback, not the intended final architecture. Destructive table removal and deleting the historical checkout recovery path are deferred until migration and regression validation. No production version changed.


## v1.1.0 Phase 4A — Operational parity (development)

Universal operational screens include the daily comparison and stock alert indicators. The comparison uses an aggregate-only sales query shared with dashboard reporting, integer centavos, the full previous local calendar day, explicit loading/error/no-baseline/neutral states, and invalidation after completed checkout, foreground resume and date rollover. Stock alerts use the shared catalog, include gram and piece quantities, and provide an inventory action when safe. Legacy migration-blocked businesses retain their existing UI temporarily. New regression definitions are included; no tests or device checks were executed. Query-plan optimization, compact overflow layout and complete legacy retirement remain follow-up work.


## v1.1.0 Phase 5A — Reusable catalog capability policy (development)

Setup, inventory, checkout, and backup validation use shared implemented capability policies. General Retail now supports optional SKU-level batch and expiry metadata like AgriVet, with a 30-calendar-day warning and combined inventory alerts. Existing rounding and schema remain unchanged. This is one batch/expiry reference per SKU, not multi-lot inventory, FEFO allocation or prescription dispensing. Warnings are informational, not checkout restrictions. Piece CSV metadata and other reusable capabilities remain follow-up work. Regression definitions added; tests not executed.


## v1.1.0 Phase 5B.1 — Piece CSV metadata

Piece-based catalog CSV accepts optional batch and expiry columns, with template capability validation before any mutation. Missing columns preserve existing values on update; present empty values clear them. Setup and inventory offer metadata-aware templates and exports where enabled. Existing CSV headers, prices, packs, images and integer stock behavior are preserved. Regression definitions added, not executed. No database schema change.


## v1.1.0 Phase 5B.2 — Domain expansion foundations

New pure domain functions define exact measurement conversions (piece, gram/kg, millimeter/cm/m and milliliter/liter), FEFO lot allocation with explicit date/unknown-expiry policy, and independent variant SKU draft generation with bounded combinations. These are deliberately not enabled in operational profiles yet. New persisted base units require a coordinated SQLite and backup migration. Lot allocation needs an atomic stock ledger and reconciliation with checkout, and variant families require durable identity and UI. Existing quote rounding and historical stock are not changed. Regression definitions added to existing test entrypoints; no tests executed.


## v1.1.0 Phase 5C.1 — Persistent variant families

Schema 15 adds two relationship tables for variant families and independent piece-based SKUs. Creation is atomic, with ordinary universal product and stock movement records. General Retail and food-service profiles enable variant creation. Backup format 15 is emitted when variant records exist; prior backup versions remain readable, and businesses without families still export format 13. Variant identity is preserved through restore and removed through reset. No separate checkout engine, pricing engine, or stock ledger is introduced. Grouped checkout selection, family edits and the native editor are separate increments. Tests added but not run.

## v1.1.0 Phase 5C.2 — Variant editor

The shared inventory screen offers Add variants for profiles with implemented variant support. A two-step native dialog generates up to 100 combinations of up to three attributes and collects a unique SKU, price, opening stock and threshold for each. All combinations are committed together through the universal inventory writer; after a successful commit a failed refresh must not cause another creation attempt. The catalog and ordinary edit dialog display family metadata. Individual variant SKUs remain the checkout selection and stock source. Grouped cashier selection and family-wide editing are not implemented. Device and automated testing remain outstanding.

## v1.1.0 Phase 5D.1 — Batch persistence and FEFO checkout

Schema 16 adds opt-in per-SKU tracking, independent lot balances and lot movement records linked to universal sale lines. Enrollment assigns old stock to an explicitly unassigned lot without inventing past batch data. New receipts and deductions reconcile aggregate stock transactionally. Tracked checkout excludes expired lots and allocates earliest expiry first; unknown expiry is eligible last and due-today is eligible. Generic stock changes (including CSV stock replacement) are rejected for tracked products. Backup schema 16 carries lot data and optional variants; old formats remain readable. Native management, sellable-stock display, expiry alert integration and device validation remain follow-up work. No tests executed.

## v1.1.0 Phase 5D.2 — Native batch workflow

The inventory action opens a batch management dialog for eligible profiles, explicitly enrolls existing stock, receives new lots, and records lot-specific deductions or damage. Tracked products use this dialog instead of generic stock adjustment. The catalog keeps physical quantities and exposes lot metadata so POS cart availability excludes expired tracked lots; header alerts include lot expiry warnings. Legacy untracked SKU expiry metadata remains informational. Batch enrollment is irreversible in this increment, historical unknown lots remain eligible last, and CSV stock replacement of tracked products is rejected. No native or automated tests executed.

## v1.1.0 Phase 5E.1 — Persisted measurement foundation

Database schema 17 widens canonical stock-unit constraints to millimeter and milliliter. Existing databases are snapshotted and migrated with bidirectional row comparison, preserved indexes/triggers and foreign-key integrity checks. Length and volume quotes use exact integer base units and centavos; no existing weight rounding changes. Backup format 17 supports new units and optional batch/variant records; previous formats remain readable. Existing capability profiles do not enable new units until the shared editor and display paths are integrated. Regression definitions added, not executed.

## v1.1.0 Phase 5E.2 — Shared measured product workflow

General Retail enables pieces, meters and liters through the existing product editor, with immutable stock dimension after creation. The shared POS, inventory adjustment, batches, alerts and reports format the appropriate stock units. Mixed carts display separate totals per dimension rather than adding unlike units. Piece CSV remains piece-only and explicitly excludes measured products from export; full JSON backup retains all records. AgriVet keeps its existing weight options. Meter/liter use one selling price per unit; gallon, alternative measured packages and measured CSV remain future work. Tests added but not executed.

## v1.1.0 Phase 5F.1 — Preparation and modifier foundation

Schema 18 adds persistent preparation definitions and immutable production run records. Food templates support piece and liter ingredients with batch tracking. Production consumes actual ingredient stock (FEFO for tracked lots) and adds finished piece stock in a single existing inventory transaction; selling finished stock does not deduct the same recipe again. Production history reconciles to canonical stock movements and is included in backup format 18. Modifier group validation, required/optional selections, price and ingredient calculations are implemented as pure domain functions, with storage reserved; checkout modifiers remain disabled until cashier selection, durable request snapshots and receipt/ingredient integration are implemented. The initial food workflow is batch production, not made-to-order recipe checkout. Native recipe UI and gram ingredient support remain follow-up work. Tests added, not executed.

## v1.1.0 Phase 5F.2 — Recipe and production UI

The shared Inventory screen provides a Recipe action on piece-based food items. The dialog edits ingredient quantities per finished item, saves definitions, previews scaled ingredient requirements and requires explicit review before production. Existing ingredient SKUs supply physical inventory; eligible balances exclude expired lots. A tracked finished product requires an output batch reference. Successful production cannot be retried from a failed catalog refresh. The UI supports prepared finished goods, not per-order ingredient consumption; gram-based ingredient setup, ingredient-only SKU roles, recipe revision audit, modifier cashier UI and recipe costing remain future work. Automated and physical validation not performed.

## v1.1.0 Phase 5G.1 — Prepared-stock modifier checkout

Food profiles support required/optional modifier groups, free choices and per-item surcharges. Cashier selection is part of the cart, durable pending request and replay identity. Checkout revalidates the configuration and surcharge, writes historical choice labels and effective per-item price, and deducts finished stock once. Modifier-linked ingredient deductions are explicitly rejected for now. Modifier configuration UI follows separately. No schema change; existing schema 18 carries configuration and historical universal sale lines. Regression definitions added, not executed.

## v1.1.0 Phase 5G.2 — Modifier editor

The shared inventory offers Modifiers for piece products in enabled food profiles. The editor supports up to 20 groups, 50 choices per group, required/optional selection limits and free or paid options. Changes are validated and saved in the existing preparation transaction, with catalog refresh after commit. Ingredient-linked choices remain unavailable. No database schema change or local tests performed. Ingredient-only roles, gram ingredients and direct made-to-order recipe consumption are separate increments.

## v1.1.0 Phase 5H.1 — Ingredient-only inventory

Schema 19 adds an explicit ingredient role for new food inventory items. Ingredient-only products have no selling options, remain in inventory and recipes, and cannot be sold directly by the cashier or checkout API. Food ingredient stock supports pieces, grams and milliliters. Product role and stock dimension are immutable in this increment; existing sellable products are not silently converted. Ingredient records are included in backup schema 19, and piece CSV excludes them. Batch production consumes these stocks through the existing ledger. Direct made-to-order and ingredient-linked modifiers are not activated yet. Tests added, not executed.

## v1.1.0 Phase 5H.2 — Ingredient-linked modifiers

Prepared-stock add-ons can reference ingredient-only SKUs and exact quantities per sold item. The modifier editor links existing ingredient inventory; checkout consumes eligible lots using FEFO and records an immutable per-sale-line consumption reference in schema 20, within the same sale transaction. Replay does not consume twice. Backup format 20 validates ingredient references, historical quote snapshots and movement reconciliation; earlier formats remain readable. Finished stock is still deducted once. Add-on stock sufficiency is enforced at checkout, not yet previewed for the whole cart. Made-to-order base recipes remain pending. Tests added, not executed.

## v1.1.0 Phase 5I — Made-to-order checkout

Schema 21 adds an explicit made-to-order mode. Active piece products require zero finished stock, no finished batch tracking and a recipe referencing ingredient-only SKUs. Checkout snapshots the recipe, merges base and add-on requirements, consumes eligible ingredient lots in the same sale transaction and records sold servings without a finished-stock movement. PREP references distinguish these records from historical ADDON records. Cart availability reserves ingredients across different products and add-ons using the loaded catalog; checkout remains authoritative. The recipe dialog selects preparation mode; production and stock writes are blocked in made-to-order mode. Backup format 21 preserves modes and consumption history even after switching back. Corrects prior schema 20 catalog-activity compatibility predicates. Piece CSV excludes made-to-order products. Regression definitions added, not executed. Catalog availability is a snapshot, not a live reservation across sessions.

## v1.1.0 Phase 5J — Services and configurable business direction

Schema 22 adds explicit non-stock service SKUs to all existing universal templates. Services use one whole-service price and the ordinary checkout, sales, history and replay identity, without creating stock movements. Inventory role is fixed at creation. Service records persist in backup format 22, including mixed food configurations. Generic stock adjustment, batch enrollment, recipes on service outputs and CSV replacement of services are blocked. Services are excluded from stock alerts; piece CSV excludes services. Regression definitions added, not executed.

Future Phase 8 design: templates are initial presets; persistent per-business capability configuration will support combining compatible features across templates. Resolve effective capabilities centrally at business scope in setup, catalog validation, checkout, backup and UI. Never authorize planned-only features. Require dependencies (e.g. ingredient inventory for recipes), preserve historical records, and block disabling features with active dependent products or unresolved transactions. Preserve template identity and existing data; customization must not require reset or template switching. This is a design direction, not yet an operational setting.


## v1.1.0 Phase 5K.1 — Receipt-linked refunds

Schema 23 adds immutable refund headers and complete receipt-line refunds, with unique request and sale-line identities. Original sales and tender records are preserved. Eligible inspected ordinary stock may be explicitly restored in the same transaction; batch-tracked or expiry-marked products, recipe outputs, services, archived items and made-to-order lines are refund-only. Refund records are visible in Activity and separate date-based refund reporting, with original sales labeled gross and the difference shown in the refund report. The current UI records a refund but does not transfer payment. Backup schema 23 reconciles refund amounts, original lines and stock movements. Legacy receipts, partial quantities within a line, atomic exchanges, external payment settlement and net dashboard metrics remain follow-up work. Regression definitions added; no local tests executed.

## v1.1.0 Phase 5K.2A — Partial returns

Schema 24 permits multiple returns against a receipt line, limited by its original quantity. Quantities are expressed in base stock units; cumulative floor allocation of the original line amount preserves the final centavo, including discounts or historical rounding embodied in that amount. Returns below one centavo are rejected. Restocking remains explicit and subject to the existing eligibility checks. Older complete-line refund records use a null returned quantity; original request payloads remain replayable. Backup format 24 is emitted for explicit quantities, while schema 23 full-line backups remain readable. The refund dialog previews quantities and amounts. Partial returns of pack/sack sales are proportional to underlying stock units, not a new sale quote. Exchange settlement and net dashboard integration are separate increments. Regression definitions added, not executed.

## v1.1.0 Phase 5L and 5M — Serialized inventory and container liabilities

Schema 25 adds serial configurations, unique per-SKU serial units and sale-linked warranty expiration. Existing ordinary individual-piece stock must be fully enumerated at enrollment; subsequent receipts require unique serials. Cashier selection reserves serials in the cart, and checkout assigns them atomically with the sale. Warranty lookup is available in Reports. Serialized refunds do not automatically restore units; claims, replacement serial workflows and warranty editing remain pending. Container Deposits in Reports records standalone collections and returns against numbered deposit records, with cumulative quantity limits and outstanding liability separate from sales. It records cash movements without electronically transferring funds or moving physical stock. Combined checkout and container inventory linkage remain pending. Backup schema 25 includes both ledgers; previous formats remain readable. Regression definitions added, not executed. These features are currently available across compatible universal products; business-level capability switches follow in Phase 8.

## v1.1.0 Phase 5 — Refund-aware sales reporting

Operational header and dashboard comparisons use net sales (gross receipt amounts less refunds recorded in the same local calendar period). Negative net sales are valid; percentages are shown only against a positive prior net baseline. Gross order totals, gross category breakdown and original receipt history remain separately labeled. The refund report calculates gross and net for its actual date range independently of search and pagination. No schema changes. Deposit liabilities are excluded from sales and refund totals. Regression definitions added, not executed. Atomic exchange settlement still requires coordinated transaction and recovery design; it is not enabled in this increment.

## v1.1.0 Phase 5N — Barcode aliases

Schema 26 adds up to twenty independent barcode aliases per sellable product, preserving leading zeros. Existing SKU lookup remains supported. Business-scoped case-insensitive uniqueness and SKU collision triggers protect manual creation, editing and CSV imports. Archived products retain code reservations. The product editor manages aliases and catalog activity captures changes. Exact cashier matching searches the entire active sellable catalog, independent of filters, and uses the ordinary selling option flow. Keyboard-wedge scanners with Enter are supported; native camera scanning and option-specific barcodes are not included. Full JSON backup schema 26 preserves aliases; CSV does not import or export aliases. Regression definitions added, not executed.

## v1.1.0 Phase 5O — Kitchen queue

Schema 27 records a single paid-sale kitchen ticket atomically for recipe-enabled food profiles with at least one non-service line. The local queue shows immutable receipt lines and advances received → preparing → ready → completed; retries do not create duplicate tickets. Completed tickets remain in backups. No unpaid orders, printer, multi-device kitchen display, order types or automatic refund cancellation in this increment. Regression definitions added, not executed.

## v1.1.0 Phase 5P–5R — Settlement and warranty replacement

Schema 28 adds checkout-linked settlement records and warranty replacement claims. A refund credit selected from Reports can be applied to a replacement cart; the original receipt remains unchanged and the return and new sale share one transaction. An optional deposit can be applied during checkout and recorded as a separate liability. Cash tender is stored explicitly in settlement records; the historical sale tender field represents effective tender for compatibility. Warranty replacement consumes an available same-SKU serial and records a non-revenue stock deduction; the defective unit is not restocked. This increment supports one replacement per original sold serial, not warranty transfer or repeat claims against replacement units. Claims on refunded receipt lines require manual review. All ledgers are included in backup schema 28. Regression definitions added; tests not executed. Physical device, financial report presentation and migration validation are mandatory before release.

## v1.1.0 Phase 6 — Retail presets

Seven available presets now share the universal engine. Hardware adds piece, pack, kilogram, sack, meter and liter selling; Grocery and Pharmacy & Medical Supplies use piece and pack selling with batch/expiry, barcode aliases and variants. Service selling remains shared. Pharmacy is retail inventory only, with no regulated prescription dispensing, patient records or clinical workflows. Schema 29 widens the business template constraint with a recovery snapshot and integrity checks for existing installations. Each new preset has 80 synthetic demo products and the existing two-year sample history generator; real setup remains empty by default. Hardware setup and inventory CSV remain piece-only; measured items are managed manually. Full JSON backups retain the template identity and all stock dimensions. Regression definitions added, not executed. Cross-template capability switches remain Phase 8.

## v1.1.0 Phase 8 — Business feature customization

Schema 30 stores an optional per-business feature selection. Existing businesses inherit preset-compatible defaults until saved. Setup and Settings expose sixteen supported feature switches; dependency validation and record checks prevent incompatible changes. Template identity remains stable. Custom Business starts with pieces and barcode support. Inventory and checkout resolve the effective selection; JSON backup format 30 preserves it. Older backups use preset defaults. Refunds and exchanges remain core operations, not feature switches. Sample setup uses the selected preset defaults. CSV setup supports pieces or the original full AgriVet weight format, not mixed-unit CSV. Regression definitions added, not executed.

## v1.1.0 Phase 7 — Specialized presets

Schema 31 widens the business template identity constraint for Bakery & Pastry, Fashion & Apparel, Electronics & Mobile Accessories, Water Refilling and Salon & Barbershop. All thirteen presets use the universal engine; the sixteen configurable business features remain available through setup and Settings. Existing preset defaults and saved configurations are unchanged. Specialized defaults enable their relevant stock dimensions, variants, recipes, services, serials or deposits. Each new preset has 80 synthetic catalog entries and uses the shared sample-history generator; sample service lines create revenue without stock movements. Real setup remains empty by default. Sample recipes, variant families, serial enrollments, deposit liabilities and warranty claims are not pre-generated; configure these with normal operations. Wastage uses existing damage/stock-adjustment workflows. Appointment scheduling, commissions and physical container tracking remain outside scope. Backup format is unchanged (up to 30); new template IDs are supported by the expanded registry. Regression definitions added, not executed.

## v1.1.0 Phase 9 — Shared UI refinement

Shared screen layout uses short-landscape side navigation, measured dashboard columns, consistent radius tokens and 48-point controls. Inventory row operations and supplementary reports use anchored action menus; settings is divided into Business, Features, Checkout, Backup and About sections. Setup supports template search and a two-column selection grid on wider screens, and feature groups collapse independently. Optional checkout deposit fields are collapsed until requested. Shared text inputs support multiline, editability and explicit accessibility labels. No database or financial rules changed. Layout regression definitions added; device screenshots and runtime checks remain pending. Further visual refinement must be based on actual tablet/phone screenshots.

## v1.1.0 Phase 10 — Performance and stability

Sample history inserts sales, receipt lines and stock movements in bounded batches (at most 900 SQL bind parameters per call), preserving deterministic order, original values and the surrounding transaction. Dashboard recent receipt summaries reuse the existing paged-report batch reader, replacing up to eight item-summary queries with at most two for the eight displayed receipts. The POS memoizes normalized search text, categories, filtered/sorted results, quick-access selection and cart reservation lookups; each visible card computes its presentation once. Pending receipt preview uses a product-ID map. Fixed an extra JSX closing sequence in the Phase 9 inventory action column. No schema or checkout-write changes. Regression definitions added, not executed. Full catalog hydration, local-date predicates, full-memory backup/export, image memory, and queue latency under large datasets still need device profiling; no measured speedup claimed. Runtime, typecheck and physical device validation remain release gates.
