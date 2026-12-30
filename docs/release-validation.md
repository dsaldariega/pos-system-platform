# UniPOS v1.2.1 — release validation

**Status: release preparation authorized December 30, 2026.** The owner reported readiness to proceed after the TextInput type fix at `a7ea11c36f903560667ca4cd5cba1993c7023ee0`. Exact final check logs and detailed physical-device/older-installation migration results were not independently captured. No automated or device test run by the release editor is claimed.

## Source and configuration

- Phases 1–13 completed as source work with 32 registered test files and a subsequent type compatibility fix.
- Version 1.2.1; Android versionCode 7; stable application ID `com.dsaldariega.agrivetpos`; existing EAS project `4b946639-efe3-4cbb-b29f-25eae760ff23`.
- Database schema and supported backup formats remain 36; no dependency changes. Old operational fallback retired. Migration-only recovery and historical reporting remain.
- Production profile: Android APK, internal distribution, production environment, no development client, local version source.

## Acceptance evidence and remaining gates

Use the [Phase 8 validation checklist](phase-8-v1.2.1-validation.md) and [Phase 13 architecture/recovery checklist](phase-13-v1.2.1-engine-retirement.md).

Record the result of `npm run check` (typecheck, full tests, Expo doctor and Android export) and detailed device acceptance. Before publication, install the finished APK over v1.2.0 on a disposable test installation and confirm version, signing compatibility, checkout, field validation, stock, held orders, history and backups. Test an older AgriVet fixture separately, including failed conversion and persisted-checkout recovery. Do not silently round incompatible historical values or reset data to force migration.

## Production build and publication

Advance main to the authorized release revision; trigger the existing EAS Android production APK profile from that exact commit without auto-submit. Verify build metadata and artifact before using tag `v1.2.1`. Do not publish an older APK under the new tag.

The latest public release remains v1.2.0 until the new APK is published. Record build ID, source revision, completion time, artifact verification and GitHub publication evidence as these occur.

[Previous release evidence: v1.2.0](release-validation-v1.2.0.md).
