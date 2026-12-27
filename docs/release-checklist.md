# UniPOS v1.1.0 release checklist

Every checkbox is pending until there is evidence from the actual candidate revision.

- [ ] Install dependencies, run typecheck, complete npm test, Expo doctor and Android bundle check.
- [ ] Complete the [physical-device validation matrix](release-validation.md) for all 13 presets and 16 features.
- [ ] Reconcile financial and inventory records; verify interrupted checkout, refunds, exchanges, deposits and warranty recovery.
- [ ] Verify v1.0.0 upgrade and legacy/current backup compatibility with independent recovery copies.
- [ ] Verify sample reset, large-data performance and tablet/phone light/dark UI.
- [ ] Resolve all critical defects and record any approved limitations.
- [ ] Owner approves production release, final version 1.1.0 and increased Android versionCode; synchronize package metadata, app config and in-app changelog.
- [ ] Build signed Android APK with the existing EAS project and production profile; verify update without uninstall and offline operation.
- [ ] Owner approves merge to main, GitHub release/tag and official APK attachment.

Distribution: GitHub Releases; no Play Store submission. No production merge, version bump, or APK build has been performed during Phase 11.
