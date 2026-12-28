# UniPOS v1.2.0 release checklist

- [x] Owner reported final local automated checks and physical-device testing successful on the development candidate (December 28, 2026).
- [x] Owner approved release preparation; app/package version 1.2.0 and Android versionCode 6, synchronized lockfile and in-app changelog.
- [x] Update README, user guide, changelog and release notes.
- [ ] Rerun npm run check on the versioned candidate, including newly registered date/time and Activity tests.
- [ ] Merge dev into main after approval.
- [ ] Build signed Android APK from main using the existing production EAS profile.
- [ ] Verify artifact version 1.2.0 (6), signing, source revision and direct update over v1.1.0 without uninstalling; retain independent backup.
- [ ] Publish GitHub release v1.2.0 with the verified APK; update publication status and date in release documentation.

Distribution: GitHub Releases only. Last published version is v1.1.0. Owner-reported tests are not a substitute for verification of the final signed APK. Detailed per-workflow logs and the exhaustive device/upgrade matrix are not independently captured.
