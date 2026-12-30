# UniPOS v1.2.0 release checklist

- [x] Owner reported final local automated checks and physical-device testing successful on the development candidate (December 28, 2026).
- [x] Owner approved release preparation; app/package version 1.2.0 and Android versionCode 6, synchronized lockfile and in-app changelog.
- [x] Update README, user guide, changelog and release notes.
- [ ] Archive final versioned-candidate test output, including date/time and Activity regression tests (not independently captured).
- [x] Merge dev into main (PR #3).
- [x] Build production Android APK from main using the existing EAS project.
- [x] Verify EAS build metadata: finished, version 1.2.0 (6), production profile, source revision b59b125.
- [x] Publish stable GitHub release v1.2.0 with APK attachment; confirm latest release and tag.
- [x] Finalize publication date and status in documentation.
- [ ] Record explicit production APK direct-update test results and independent binary/signing verification.
- [ ] Refresh README screenshots using the production APK (non-blocking documentation follow-up).

Published December 28, 2026: [v1.2.0](https://github.com/dsaldariega/pos-system-platform/releases/tag/v1.2.0). No Play Store submission. See [release validation](release-validation-v1.2.0.md) for evidence and remaining verification.
