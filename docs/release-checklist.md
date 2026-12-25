# UniPOS v1.0.0 release gates

Release candidate; source reviewed, not certified. Keep dev separate from main. Distribution is a signed standalone Android APK through GitHub Releases, not Play Store.

## Local developer checks

- [ ] Install dependencies with npm install; commit any valid lockfile refresh to dev.
- [ ] npm run typecheck
- [ ] npm test (Node with node:sqlite support)
- [ ] npm run doctor
- [ ] npm run bundle:check

## Physical-device regression (disposable sample business)

- [ ] Fresh setup and two-year sample generation for General, AgriVet, Milk Tea & Coffee and Restaurant.
- [ ] Existing AgriVet upgrade without uninstall: compare IDs, stock, sales, photos and recovery snapshot (schema 14).
- [ ] Cash checkout: price/quantity, change, stock, invoice, Activity; repeated fractional kilo/sack/peso additions; piece/pack/menu options.
- [ ] Rapid taps, insufficient stock/payment, stale prices, last-item undo, clear and navigation guards.
- [ ] Interrupt before/after checkout commit; reopen, retry exact request, reject cancellation after commit; exactly one sale and stock deduction.
- [ ] Search, scanner (HID + Enter), favorites, recently sold, optional sound/vibration on actual hardware.
- [ ] Product edit, stock adjustment and CSV add/update, malformed CSV rollback and price-change activity.
- [ ] Sales and Activity 10/20/30 pagination on 7k+ records, local date filters, totals, transaction/activity detail and full filtered export.
- [ ] Same-business backup restore with images and schema 2/8/13 compatibility as applicable; fresh restore; reject wrong business, corrupted/oversized files and pending checkout.
- [ ] Recovery snapshot before reset, failed snapshot/restore leaves original business intact; sample reset returns default theme.
- [ ] Light/dark/custom themes, touch targets, long names, landscape tablet/phone, keyboard and modal dismissal.

## Release scope and limits

AgriVet stays on legacy engine; universal AgriVet activation remains disabled. Food-service sizes are individual finished-item SKUs; recipes, modifiers, kitchen, refunds, discounts and digital payments are deferred. Favorites and checkout feedback are device-local and reset on restore. Sample business is not isolated Demo Space. Inventory catalog and explicit export/backup can allocate full datasets. Native audio and physical performance must be verified. Cloud sharing is manual, not automatic sync.

## Packaging (only after gates pass and approval)

- [ ] Confirm app version 1.0.0, package identity, signing credentials and changelog.
- [ ] Build standalone APK using EAS profile production; install on test device and verify offline.
- [ ] Approve merge to main and create GitHub release tag v1.0.0 with signed UniPOS-v1.0.0.apk.

No APK built or main merged in this stabilization pass.

## Production APK configuration

Use `npx --yes eas-cli@latest build --platform android --profile production` from the verified main revision. Production selects the production EAS environment, disables the development client and builds a signed APK for direct distribution (internal distribution, not Play Store). The existing EAS project and app identifiers are retained. Android versionCode 2 supersedes the prior development APK's versionCode 1; future releases must increase it. The previous preview build stopped before native compilation because extra.eas.projectId was absent. No store submission is intended.
