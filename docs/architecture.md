# UniPOS System Platform — Phase 2A–2E

> **Current development architecture (v1.2.1 candidate):** All 13 presets use the Universal POS Engine. The original operational host, controllers, write repositories and fallback have been retired on dev. Original-format data migration, historical reporting and recovery of previously persisted checkouts remain supported. The sections below are historical implementation notes, not current engine-selection instructions. See [Phase 13 retirement review](phase-13-v1.2.1-engine-retirement.md). The published APK remains v1.2.0 pending acceptance.


## Domain boundaries

- Platform identity: installed app name and stable package identifiers.
- Business profile: independent business identity, PHP currency and immutable template selection.
- Template registry: AgriVet is the only available template; other IDs are reserved.
- Layout: Product Grid and Compact List identifiers; only the existing grid is implemented today.
- Appearance: separate light/dark/system mode and customizable color model; runtime persistence and contrast validation are later work.
- Operations: existing sales, cart, inventory and SQLite logic remain unchanged.

## Approved roadmap

Multi-business-ready persistence with one business initially; empty inventory for new businesses; single-page landscape onboarding; coming-soon template cards; customizable colors; two layouts; permanently locked template selection; PHP only; Activity navigation; local and optional cloud backup. Cloud provider remains undecided.

## Phase 2A boundary

Phase 2A introduces types, defaults, validation policies and platform identity only. Runtime business identity uses the legacy display fallback until Phase 2B/4. The existing database name, Android package, iOS bundle identifier, Expo slug, scheme and seed behavior remain unchanged. No schema migration, product creation, onboarding, new layout, backup service or custom theme UI is implemented here. Template immutability is a domain guard now; persistence enforcement follows in later phases. Existing numeric storage and calculations are unchanged.

## Phase 2B: database foundation

- Schema version 1 uses SQLite user_version and a single startup transaction. The historical schema upgrades for missing sack size, sack price, peso flag, batch/expiry and sale-item category are retained. Existing sack prices are never recalculated.
- A legacy database is identified by the four operational tables, not product count. A partial or unrecognized schema is rejected. Existing empty legacy catalogs remain empty. Fresh databases have no business profile or operational records.
- Before legacy schema writes, integrity and foreign-key checks run and VACUUM INTO creates a WAL-consistent recovery copy beside the database. Snapshot failure prevents migration. Keep these private recovery copies until migration is verified; they are database-only, not portable business backups. Product image files remain in their original locations.
- Existing rows receive the stable legacy-agrivet business ID without rewriting their primary keys. Row counts and relationships are validated before commit. The old SQLite filename, package identifiers, numeric values and checkout code remain unchanged.
- Business profiles/settings persist the AgriVet template, PHP and default appearance/layout. Template, currency and ID are immutable. The default legacy business_id on operational tables is a temporary compatibility bridge for existing INSERT statements; triggers validate ownership and sale-item relationships. Full repository scoping and business-specific uniqueness are Phase 2C, not complete yet.
- The startup provider blocks operational screens until a business is present and shows a retryable error if initialization fails. Fresh installs intentionally show a temporary unconfigured-business screen until Phase 4 onboarding. Do not release this intermediate build to new users expecting a usable setup flow.
- Migration tests cover historical schema, current pricing preservation, fresh installs, repeat startup, failure rollback and recovery callback failure. Native SQLite recovery snapshot and device upgrade behavior need physical validation.

## Phase 2C: explicit repository ownership

All operational repository entry points require an explicit active business ID. Reads, updates, joins, duplicate checks and inserts are scoped; CSV exports query the selected business at export time. The single-business guard rejects unknown or ambiguous IDs. Global SKU and invoice uniqueness remain conservatively enforced by the existing schema; changing these requires a future table rebuild, before enabling multiple businesses. The legacy default remains in the physical schema for migration compatibility but is not used by repository writes. Business switching is not implemented.

## Phase 2D: shared POS controller

The feature-level POS controller owns selection, selling input, cart, quantity adjustment, tender and checkout state. Both current and future layouts consume actions rather than raw cart setters. Pure cart functions reuse the existing AgriVet selling calculations and stock validation. The checkout coordinator exposes typed success/error/busy results and suppresses duplicate in-flight submissions; the repository remains the sole atomic persistence boundary. The UI lock remains held through refresh. A committed sale followed by a refresh failure is reported as saved rather than failed. No pricing formulas, database schema or invoice references were changed. Persistent idempotency and stale-price policy remain later work. Run npm run test:pos for focused regression tests.

## Phase 2E: foundation review

Source review confirms explicit ownership in operational SQL, a single-business startup guard, the existing transactional migration path, and a shared cart/checkout controller. Operational writes are now serialized on the shared SQLite connection to reduce overlapping transaction risk; rapid cart actions use the latest cart snapshot rather than a render-time closure. Reads are not serialized; this is not a full transaction-isolation guarantee. No pricing formulas or schema versions changed.

### Phase 5 layout switch (approved)
- Grid/List toggle directly in POS beside search/sort, accessible on compact and tablet landscape layouts.
- Persist the chosen layout per business, keep the same controller instance and retain cart, quantities, search, category, subcategory and sorting when switching.
- Layout changes never change the locked business template. Both views use the same product selection, pricing and checkout.
- No toggle UI is implemented until Phase 5.

### Remaining validation and limits
- Run typecheck, focused foundation tests and existing tests locally before release. Tests have been written, not executed by this review.
- Native device migration and recovery snapshot verification, offline checkout, CSV and rollback tests remain mandatory release gates.
- Fresh installation remains intentionally blocked until onboarding. No cloud integration exists yet.
- Global SKU/invoice uniqueness, explicit schema ownership defaults, stale prices, durable checkout idempotency, and financial precision remain tracked for later work; multiple business switching is disabled.
- Runtime theme/layout persistence and actual business branding remain later phases.


## Validation

Run npm run typecheck and npm test locally; npm run check additionally invokes Expo Doctor and an Android export. Physical-device validation is required before release.

## Phase 3: template-driven AgriVet catalog

The static registry describes the operational AgriVet template and reserves three coming-soon templates. Schema version 2 adds business_categories, populating defaults and preserving existing category labels without modifying sales or products. Product creation and category creation are business-scoped, serialized and audited. New products start with explicitly entered stock (default zero). Category labels are additive; rename/delete and product archival are deferred to avoid invalidating historical labels. Existing CSV imports still update matched products only, with categories validated against the business catalog. New-business creation and default category initialization for onboarding belong to Phase 4. Grid/List switching belongs to Phase 5. Existing calculation utilities are retained.

## Phase 4: single-page business setup and bulk catalog creation

Fresh installations open a landscape setup page. Existing business profiles bypass setup. The setup persists business name, optional logo/address/contact, locked AgriVet template, PHP, initial light/dark preset and Product Grid. Full custom colors and switchable layouts remain Phase 5. Business creation, default categories and optional catalog CSV rows are committed in one transaction; any failure rolls back the business and catalog. No sample products are seeded. CSV download/share uses the native share sheet, and the upload is parsed before setup submission. Inventory also exposes a separate create-only bulk import and template download, retaining the existing update-only import. Duplicate SKUs or names cause rollback; custom categories are created from imported rows. Blank stock defaults to zero. Maximum 5000 rows and 5 MB per file. CSV image imports are not supported. Physical validation remains required.

## Phase 5: persistent appearance and layout switching

Grid and Compact List are presentation choices available beside POS search. Only the product FlatList remounts when columns change; the shared controller, cart, filters and sorting remain mounted. Layout and appearance settings are saved per business in existing business_settings columns. Appearance supports light/dark/system, four presets, separate light/dark custom HEX palettes, preview, reset, and 4.5:1 validation of key text/surface and white primary button pairs. Semantic status colors remain protected. The sidebar displays the configured logo on wide screens. Existing onboarding retains preset-only initial setup; full customization is available from the operational header. Native system theme and contrast across all legacy components require device testing; custom palette validation is not a full accessibility audit. No operational schema or selling rules changed.

## Phase 6: interface refinement

Activity replaces the user-facing Audit tab; existing audit storage and export type remain unchanged. Inventory exposes Add product and an Import / Export menu with separate create/update operations. Shared selection menus use a bounded native modal, compact buttons have 44dp minimum height, toast motion respects system reduced-motion preference, compact POS cards and list stock status are refined, and empty catalogs link to Inventory. Header preset swatches are consolidated into Appearance. Dashboard descriptions and shared table readability are improved. No operational schema, calculations or repositories changed. Physical landscape and palette checks remain required; this is source-level refinement, not a device-certified accessibility audit.

## Phase 7: business settings and backups (initial implementation)

Settings edits mutable business profile fields and retains locked template/currency. Bulk-create CSV now previews before confirmation. Versioned JSON backups include operational tables, settings, categories and referenced images encoded in base64. Restoration is restricted to the same business ID and requires an empty cart, explicit RESTORE confirmation, a pre-restore recovery file, and transactional replacement with foreign-key validation. Restore onto a fresh installation or another business is not supported yet. Native sharing permits manually saving to installed cloud storage providers; this is not direct authenticated cloud integration or scheduled sync. Backup files contain private operational data and are not encrypted. Physical-device verification and broader malformed-backup testing are required before release.

### Philippine currency policy

PHP is the sole supported currency. It is assigned internally from BUSINESS_CURRENCY during onboarding; no currency selector or locked currency field is displayed in setup or Settings. Retain persisted currency metadata, validation, and immutable database constraints for compatibility. No conversion or changes to calculations are required.

## Phase 8: release hardening, first pass

Fresh-install recovery accepts a versioned backup before business creation, preserves the original business ID, and requires all operational tables to be empty. Existing businesses can restore only their own backups. Restore validation checks IDs, relationships, settings, dates and financial field types; it does not prove authenticity or reconcile every historical amount. Checkout rejects changed prices, sack sizes and disabled peso selling against the current catalog, rounds change to cents and avoids invoice timestamp collisions inside the serialized write. Existing invoice IDs and pricing formulas remain unchanged. CSV rejects unterminated quotes. Remaining risks: cumulative peso rounding, durable checkout idempotency, complete transaction isolation, direct cloud authentication, archival and category maintenance, large catalog performance, full UI contrast and modal verification. No release certification until local checks and physical-device regression pass.

## Phase 8B first increment: protected reset and demo catalog

Reset requires the literal RESET POS, no active cart or conflicting UI operation, and a successful full local backup. The deletion transaction removes scoped operational rows, categories, settings and the profile; the profile deletion guard is restored in the same transaction. Other app files, including recovery backups and images, are retained. Export a backup outside the app before reset. Demo creation is available on unconfigured onboarding only: 30 synthetic AgriVet products with DEMO SKUs, business ID prefix demo-, and a persistent header warning. No real business is seeded. Sample sales are not generated yet. Demo is a single active business, not a parallel sandbox. Cart and checkout totals sum rounded centavos without changing per-line formulas; checkout is blocked after a committed sale whose reload fails. Durable idempotency and full transaction isolation are still outstanding. General Retail remains disabled until piece-based storage and all unit-aware UI, CSV, backup and migration paths are implemented.
