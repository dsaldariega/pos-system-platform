# UniPOS release gates

Do not merge or distribute an APK until the following checks pass. Phase 8 is a source-level hardening pass, not a verified release.

## Developer checks

- [ ] Pull dev, install locked dependencies, run npm run typecheck.
- [ ] Run npm test (includes migration, cart, theme, catalog and backup format tests).
- [ ] Run npm run doctor and npm run bundle:check when ready for packaging.

## Physical device checks (use disposable test data)

- [ ] Fresh install: empty business setup; optional CSV creates products and correct stock; restart retains configuration.
- [ ] Upgrade existing AgriVet installation without uninstalling; compare original IDs, sales, stock, images, and reports; verify recovery snapshot exists.
- [ ] Complete kilo, sack and peso-value sales; verify independent sack price, change, stock deduction, receipt totals and activity.
- [ ] Test insufficient stock, repeated checkout taps, stale price edits, cancelled checkout, and failure rollback.
- [ ] Switch Grid/List mid-order and after restart; verify cart, search, filters, sort and layout persistence.
- [ ] Test duplicate/malformed CSV, cancel import, create-only vs update-only, zero initial stock, custom category.
- [ ] Export backup with images, restore same business after confirmation, compare all record IDs and values, verify recovery copy.
- [ ] Restore backup into a fresh unconfigured installation; verify original identity, settings, pictures and sales; reject a different-business backup in configured installation.
- [ ] Test corrupted and oversized backups, insufficient storage, denied file permissions, and offline behavior.
- [ ] Check landscape phones/tablets, keyboard, cart sheet, modal scroll, accessibility and all appearance modes.

## Outstanding release risks

Durable transaction idempotency, cumulative rounding reconciliation, direct cloud provider authentication, full transaction isolation, safe archival, category maintenance, and performance at large data volumes require follow-up. Do not represent manual cloud sharing as automatic synchronization. No production deployment or merge to main is approved by this checklist.
