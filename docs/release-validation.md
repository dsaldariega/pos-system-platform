# UniPOS v1.2.1 — release validation

**Status: v1.2.1 published December 30, 2026.** The owner reported readiness to proceed after the TextInput type fix at `a7ea11c36f903560667ca4cd5cba1993c7023ee0`. Exact final check logs and detailed physical-device/older-installation migration results were not independently captured. No automated or device test run by the release editor is claimed.

## Source and configuration

- Phases 1–13 completed as source work with 32 registered test files and a subsequent type compatibility fix.
- Version 1.2.1; Android versionCode 7; stable application ID `com.dsaldariega.agrivetpos`; existing EAS project `4b946639-efe3-4cbb-b29f-25eae760ff23`.
- Database schema and supported backup formats remain 36; no dependency changes. Old operational fallback retired. Migration-only recovery and historical reporting remain.
- Production profile: Android APK, internal distribution, production environment, no development client, local version source.

## Acceptance evidence and remaining gates

Use the [Phase 8 validation checklist](phase-8-v1.2.1-validation.md) and [Phase 13 architecture/recovery checklist](phase-13-v1.2.1-engine-retirement.md).

Record the result of `npm run check` (typecheck, full tests, Expo doctor and Android export) and detailed device acceptance. For remaining acceptance evidence, install the published APK over v1.2.0 on a disposable test installation and confirm version, signing compatibility, checkout, field validation, stock, held orders, history and backups. Test an older AgriVet fixture separately, including failed conversion and persisted-checkout recovery. Do not silently round incompatible historical values or reset data to force migration.

## Production build and publication

- Main release revision and v1.2.1 tag: `7dc16b5fb238ba1233d3f32cf98f92b560aa6861`.
- EAS [production Android build](https://expo.dev/accounts/dsaldariega/projects/agrivet-pos/builds/d7fe2d33-b19d-4ee3-b9ed-6a38ddf3e792) finished December 30, 2026, 1:24 PM Philippine time (05:24:50 UTC); version 1.2.1 (7), internal distribution, APK, matching release revision.
- [Stable GitHub release v1.2.1](https://github.com/dsaldariega/pos-system-platform/releases/tag/v1.2.1) published December 30, 2026, 2:11 PM Philippine time (06:11:14 UTC); latest release, not a draft or prerelease.
- Published asset: `UniPOS-v1.2.1.apk`, 102,611,823 bytes. GitHub-reported SHA-256: `90e2e6a940d7f90c0cc62aadd56c93c1f2aabd35a4f4b086e9fa3358a0aa4963`.
- Ten owner-provided v1.2.1 screenshots are included under `docs/screenshots/v1.2.1/`, cropped to exclude Android system bars. They show synthetic AgriVet operating data; they are not a substitute for complete acceptance results.

Build and publication metadata verified. Independent EAS/GitHub binary comparison, signing verification, full local test logs and detailed upgrade/recovery acceptance are not archived. The post-release documentation update leaves the APK and tag unchanged.

[Previous release evidence: v1.2.0](release-validation-v1.2.0.md).
