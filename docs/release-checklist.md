# UniPOS v1.1.0 release checklist

Every checkbox is pending until there is evidence from the actual candidate revision.

- [x] Owner reported final local checks OK; detailed command output not independently captured.
- [ ] Complete the [physical-device validation matrix](release-validation.md) for all 13 presets and 16 features.
- [ ] Reconcile financial and inventory records; verify interrupted checkout, refunds, exchanges, deposits and warranty recovery.
- [ ] Verify v1.0.0 upgrade and legacy/current backup compatibility with independent recovery copies.
- [ ] Verify sample reset, large-data performance and tablet/phone light/dark UI.
- [ ] Resolve all critical defects and record any approved limitations.
- [x] Owner approves release preparation; set app/package version 1.1.0 and Android versionCode 5, synchronize lockfile and in-app changelog.
- [ ] Build signed Android APK with the existing EAS project and production profile; verify update without uninstall and offline operation.
- [ ] Owner approves merge to main, GitHub release/tag and official APK attachment.

Distribution: GitHub Releases; no Play Store submission. Phase 12 release metadata prepared; signed APK verification and publication remain outstanding.
