# UniPOS v1.2.0 — Business Productivity Update (development roadmap)

v1.1.0 remains the published version. The v1.1.1 UI/UX polish is an internal milestone; its changes will ship with v1.2.0. Do not bump app version or Android versionCode, create a public v1.1.1 release, or start an APK build during this milestone. Develop on dev, preserve existing data and backups, and test direct upgrades from the published v1.1.0 before a production release.

## Internal polish milestone (v1.1.1)

- [x] Shared appearance selector: Light, Dark and System with icon and label; maintain existing settings and theme presets. Disable editing controls during appearance save and align preview with device mode for non-custom presets.
- [x] Shared busy-button feedback, disabled dropdowns with stale measurement protection, shared pagination, distinct loading/empty/error states in operational tables, contextual catalog guidance and Settings success/error/warning feedback. Existing thumbnail fallback and dialog backdrop patterns reviewed; no replacement artwork or global modal rewrite needed from source review.
- [ ] Device review of icon alignment, image placeholders, dialog dimensions, table/filter wrapping and accessibility text scaling.
- [ ] Review dark-mode contrast and narrow landscape layouts with real device screenshots.
- [x] Source-level stability pass: consistent 50 MB UTF-8 backup file checks on import/export/recovery, fail closed before destructive reset/restore if a recovery file cannot be written, bounded bulk inserts for legacy/canonical restore and catalog activity, and retryable canonical session startup.
- [ ] Validate large backups, disk-full errors, recovery rollback, and performance on physical devices. Full-memory JSON processing remains; larger than 50 MB backups need a future storage/format strategy. Reporting date predicates retained pending profiling.

Shared appearance and feedback source changes are implemented; automated checks and device validation have not been run.

## v1.2.0 proposed scope

1. Digital non-fiscal PDF receipts — source implementation added: auto-save defaults on; Settings → Checkout can disable it. PDF creation runs outside the sale transaction and checkout queue, uses stored sale lines and actual settlement amounts, and saves to private app storage. Manual regeneration and sharing from checkout/sales history. Derived PDFs and device-local receipt preferences are not included in JSON backups; reset/restore invalidates pending receipt tasks and attempts to delete local PDFs. Previously exported copies are unaffected. Historical regeneration uses current business branding. Schema 32 adds only a local receipt preference table; backup schema 30 unchanged. Install the SDK 58 expo-print dependency with npx expo install expo-print to refresh package-lock.json before running checks. Native PDF generation and device flows remain unverified. Receipt settings display the actual document-directory URI; on Android, an explicit Export to folder action uses the system directory picker to save an independent PDF copy (recommended Documents/UniPOS/Receipts). Automatic checkout continues to save only to private app storage, never requests folder permissions, and does not open a picker. No new dependency for the folder export.
2. Supplier records and delivery history — source implementation added: Inventory → Suppliers opens the directory and paginated purchase history. Optional contact/notes, edit/archive/reactivate, supplier-specific history, and optional supplier/total cost on regular, batch and serial restock. Purchase metadata is recorded atomically against the stock movement, with historical supplier name and integer-centavo total. Unknown cost remains unknown (zero means an explicitly free receipt); existing stock and sales are not backfilled. Schema 33 adds suppliers/purchase_receipts; backup schema 32 applies when purchasing data exists, older formats remain accepted. No separate navigation tab or new dependency. Cost allocation, cost-at-sale snapshots, operating expenses and profit calculations remain Phase 5. Source regression tests added; no checks or physical validation run.
3. Cost, profit and expenses: establish a costing policy before implementation, snapshot cost at sale, account for refunds/exchanges and avoid inventing missing historic costs. Expense records and reports remain local.
4. Cash register: opening/closing cash, cash additions/withdrawals, reconciliation, cash sales/refunds/exchanges and refundable deposits distinguished from revenue. Daily, weekly, monthly, yearly and custom-date PDF/CSV export proposed.
5. Hold/resume orders: persist unfinished carts locally without posting sales or stock deductions; revalidate prices, stock and configuration before checkout. No customer profile needed.
6. Stocktaking: build on existing inventory movements; preview recorded versus counted quantities, reconcile in a transaction, preserve batch and serial constraints and audit reasons. No new sidebar tab proposed.

## Deferred

Multiple payment methods (retain cash only), discounts/promotions, customer profiles, and camera barcode scanning. Retain existing external keyboard/HID scanner functionality. No printer hardware integration required for initial receipt scope.

## Release gates

Confirm feature rules and accounting/stock semantics before implementation. Keep shared Universal POS workflows across applicable templates; use optional controls when appropriate. Preserve existing database/backup compatibility, transactional integrity, offline operation and checkout replay safeguards. Complete source checks and physical device validation, including v1.1.0 direct upgrade, before final v1.2.0 metadata, main merge and production APK from main. This is a plan, not a claim that these features are implemented.
