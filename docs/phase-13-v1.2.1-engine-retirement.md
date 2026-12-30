# Phase 13 — single-engine retirement review and acceptance

Approved R01–R08; Phases 9–13 are separate development commits. Source review confirms one application index route, one operational host, and a distinct migration-only recovery screen. Sixteen obsolete source modules were deleted. All thirteen templates use the shared canonical catalog, checkout, validation, reporting and business capabilities. No new original-engine cart or checkout preparation path exists.

## Deliberately retained compatibility
- Stable app/package/database identity, schema 36, historical products/sales/items/activity and old backup decoders.
- Startup conversion with verified recovery snapshot, preflight, transaction reconciliation and rollback; blocked migration does not reopen the old POS.
- Recovery-only completion of a checkout that was persisted before upgrade. The user can acknowledge an already saved receipt, recover the exact paid pending request, or explicitly cancel an unsaved request after confirming payment was not collected or returned. No editable cart, new order, or arbitrary old transaction API remains.
- Old backup normalization, read-only historical reports, historical quote validation and established weight-selling rounding. These are data compatibility and business-rule utilities, not another POS engine.
- Existing same-business/engine restore restrictions remain. Unsupported precision, corrupt pending payloads and failed integrity checks may still require assistance or recovery from a compatible original backup. JSON export/restore is blocked while a checkout is unresolved. Do not uninstall, reset, silently round, or delete old tables to force conversion.

## Acceptance gates
Source changes and regression definitions are committed; automated execution and physical upgrade tests are not independently completed. Run from repository root:
```sh
git switch dev
git pull --ff-only origin dev
npm run check
```
The suite now includes source import/retirement and startup routing tests, persisted checkout recovery and existing migration, data recovery, and cross-template tests.

- [ ] Fresh setup and sample data for all 13 templates; confirm common host, validation and sales/stock behavior.
- [ ] Existing v1.2.0 universal installation opens normally, with prior data, held orders, receipt settings, theme and backups preserved.
- [ ] Disposable original AgriVet installation with representable inventory: upgrade creates a verified snapshot and converts catalog; historical sales, stock and Activity reconcile; new checkout uses universal records only.
- [ ] Migration blocked by pending sale: screen offers only recovery controls. Test unsaved/canceled, saved-but-unacknowledged, and paid original request; no duplicate sale or stock deduction. Test mismatched/stale request rollback.
- [ ] Unsupported historical decimal precision and snapshot failure: original records unchanged, clear recovery explanation, safe retry; where allowed export recovery JSON and restore same-business original backup after saving recovery copy.
- [ ] Restore compatible original JSON in empty/universal installation and confirm normalization, historical reports, photos and values; restore current JSON with new features and held drafts.
- [ ] Verify route/layout/status bar and landscape keyboard behavior on physical device, including recovery screen.
- [ ] Complete remaining [Phase 8 validation checks](phase-8-v1.2.1-validation.md).

## Release boundary
Application and lockfile remain version 1.2.0; Android versionCode remains 6; no dependency change, schema migration, main merge, tag update or APK build. The published v1.2.0 README/release remain accurate for that artifact. Only after owner acceptance should v1.2.1 metadata and release notes be prepared.
