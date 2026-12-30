# Phase 8 — final source review and local acceptance

## Status
All approved D01–D10 implementation phases addressed on dev, with one commit per phase. Phase 8 covers source review, final presentation safeguards and acceptance planning. It is not approval to publish v1.2.1.

- Phase 3: POS selling quantity/value, tender, deposit and refund validation.
- Phase 4: products, stock, purchases, suppliers, variants, recipes, modifiers, serials and stocktake.
- Phase 5: financial forms and date ranges.
- Phase 6: onboarding/settings, appearance, exact confirmations and legacy fields.
- Phase 7: manual/CSV parity and registered tests for 13 presets and full configurable capabilities.
- Phase 8: stable input wrapper when errors appear, safe legacy previews, release-readiness checklist.

Verified by source/metadata inspection: 30 test files registered; package and app versions 1.2.0, Android versionCode 6; dependency manifest/lock agreement; no migration, backup format or calculation-module changes. No runtime verification performed here. Existing write-boundary/domain checks remain authoritative. Legacy decimal precision is deliberately retained; new canonical numeric entries and canonical CSV use strict unit-specific precision. Date controls are text-based with calendar validation, not native pickers. Focus/scroll-to-error and physical layout remain to be checked; form-level conflict feedback is retained.

## Required local acceptance (owner)

```sh
git switch dev
git pull --ff-only origin dev
npm run check
```

Record command output. Do not merge or build if any check fails. This suite includes all existing tests, shared validator tests, template/CSV parity tests, Expo doctor and Android export.

### Device checklist
- [ ] Verify all 13 preset defaults plus custom capability combinations; confirm numeric keyboards for pieces, measured quantities, prices, costs and cash.
- [ ] Enter invalid/pasted values (letters, exponent, multiple decimal points, excess precision, separators, overflow); no mutation or silent correction; show field-specific feedback.
- [ ] Enter valid decimals and leading-zero SKU/barcode/serial values; verify scanner/HID and search.
- [ ] Product create/edit, pack/sack options, zero disabling rules, services and ingredient-only products; verify inactive fields don't block saving.
- [ ] Receive stock, batch/expiry, purchase cost blank vs zero, suppliers, variants, recipes, production, modifiers, serial enrollment/warranty and stocktake blank vs explicit zero.
- [ ] Checkout exact/insufficient tender; deposit issue/return; refund quantity bounds; equal/negative exchange due; held-order recovery and pending-checkout retry.
- [ ] Expense date/amount/void reason, register opening/actual zero, positive movements, discrepancy note and invalid date ranges.
- [ ] Business setup/settings, combined contact text, theme HEX, recovery and reset confirmation (disposable business only).
- [ ] CSV add/update, duplicate identifiers, explicit stock update, legacy precision and canonical precision. Reject invalid rows without partial write.
- [ ] Existing v1.2.0 business and legacy recovery; export independent backup, restore on disposable installation, reconcile inventory/sales and held drafts.
- [ ] Landscape phone/tablet, light/dark, enlarged font scale, keyboard opening/closing, validation errors and long modal content. Check field focus and accessibility.
- [ ] Confirm valid inputs retain prior business results, pending transaction replay and receipt generation.

## Release gate
After local and physical verification and explicit approval, update version metadata to 1.2.1, release notes, main merge and production APK as separate release steps. None of those steps is authorized or executed in this implementation phase. Do not alter the v1.2.0 tag or published APK.

## Additional acceptance gate — engine retirement

Phases 9–13 replace the original operational fallback with migration recovery. Run the complete checks again, including the registered startup and source architecture tests, and follow [Phase 13 recovery/device matrix](phase-13-v1.2.1-engine-retirement.md). The previous legacy-form and CSV acceptance items are superseded by migration-only compatibility; new entry uses universal precision.
