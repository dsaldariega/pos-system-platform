# UniPOS v1.2.1 — Input Validation & Reliability Update

## Phase 1 — source audit and proposed decisions

Baseline: published v1.2.0, dev commit bb8b03271e81962fd3564771966290c2db7266f3. Scope: user-entered fields in the universal engine, conditionally displayed business capabilities, supported legacy AgriVet recovery/operation, setup/settings, search, CSV ingress, and write-boundary validation. This is a source-level audit of the principal forms and representative validators, not an exhaustive runtime trace of every conditional branch. No application code, schema, backups, dependency versions or release metadata changed. No tests executed in this phase.

## Findings

| ID | Priority | Evidence | Proposed resolution |
| --- | --- | --- | --- |
| V01 | High | retail-product-dialog.tsx renders all main fields with the same untyped Input, including price, opening/low stock and sack size. | Explicit field type per descriptor, dynamic measurement precision and keyboard. |
| V02 | High | Shared Input in components/ui.tsx has keyboardType:any, no error, required indicator, maxLength or blur support; defaults autoCorrect and capitalization on. | Typed native props, field-specific semantic input modes, inline accessible error and hint, consistent theme. Preserve existing callers during migration. |
| V03 | High | Legacy product-create-modal.tsx and main.tsx use Number() directly, and some handlers strip nonnumeric characters; blank, scientific notation or malformed paste can be misinterpreted. | Strict complete-value parsing, never silently delete characters or turn invalid input into another valid number. Preserve legacy recovery compatibility and existing supported numeric precision unless explicitly approved. |
| V04 | High | quantity-input.ts has good exact scaled integer parser but supports positive values only; retail-product-dialog.tsx, purchase-fields.tsx, modifier-editor.tsx, current-order.tsx, register-dialog.tsx duplicate zero/whole-number logic with differing patterns. | Reuse strict scaled parser with explicit required/optional and positive/nonnegative policies; distinguish absent, zero and invalid. |
| V05 | High | Refund, register, expense, checkout, deposit and inventory operations have domain checks but inconsistent field errors; some only disable actions or show generic dialog error. | Field errors on blur/submit; retain cross-field/domain checks and atomic writes. Revalidate on submit; focus or scroll to first invalid field. |
| V06 | Medium | Report dates, expiry and expense dates are plain text fields despite existing validDateKey/validPeriod. | Shared date field with YYYY-MM-DD validation and optional clear; consider native picker only after dependency/UX approval. Preserve blank open-ended report filters and date semantics. |
| V07 | Medium | SKU/barcode/serial entry and scanner search require exact strings; shared Input defaults can autocorrect/capitalize. | Identifier-specific input settings; reuse existing uniqueness and normalization rules; preserve leading zeros and HID Enter handling. |
| V08 | Medium | Setup/settings contact and supplier contact are generic free-text fields. Supplier contact is a combined field, not a dedicated phone/email. | Keep free-text combined contact; use phone/email keyboard and validation only for genuinely dedicated fields. No forced data-model split. |
| V09 | Medium | Existing supplier name/contact/notes and stocktake reason use slice truncation; other text fields may lack visible limits. | Show applicable length limits, keep existing domain maxima, reject invalid submission instead of silently truncating pasted content. New maxima for unconstrained fields require approval. |
| V10 | High | CSV parsers have separate numeric/required/duplicate checks and differing update semantics. | Audit parity at manual/import/write boundaries; preserve supported headers, optional defaults and row errors, explicit update stock values. Do not tighten historical backup decoding automatically. |
| V11 | Medium | Custom theme inputs rely on existing HEX and contrast validation. | HEX input with exact format hint and field feedback; retain contrast requirements. |
| V12 | High | Keyboard type is only a hint, not a validator; scanner, paste, programmatic values and direct repository writes can bypass it. | Validate complete raw string and parsed domain values before persistence; retain safe-integer, stock availability, uniqueness, settlement and transaction checks. |

## Field inventory and proposed contracts

Use text for identifiers and human-readable labels, numeric keyboard for arithmetic values, and typed date/HEX/confirmation fields. Numeric regex checks final value, not partial editing. Drafts may be empty or temporarily incomplete; no persisted invalid data. Use existing exact integer-centavo/base-unit conversion; no rounding excess precision. Do not replace existing backend constraints with UI-only checks.

| Area / source | Fields | Contract |
| --- | --- | --- |
| onboarding/business-setup, settings/settings-modal | Business name, address, contact | Required trimmed name; optional free text for address/contact, multiline where useful; no alphabet-only regex or mandatory phone/email. |
| onboarding/settings recovery | RESTORE, RESET POS | Exact existing confirmation token; no automatic case conversion; existing safeguards. |
| onboarding, catalog, inventory, suppliers, reports, serials, stocktake | Template/product/SKU/barcode/record/supplier/serial searches | Optional text, no required/format restrictions; preserve HID scanning path, exact lookup and leading zeros. |
| inventory/retail-product-dialog | SKU, product name, category, subcategory/size | Required SKU/name/category; category cannot be reserved All; optional subcategory; preserve uniqueness rules and valid Unicode names. |
| retail product | Piece/menu/service/kilo/meter/liter selling price | Decimal, positive where enabled, at most 2 decimals, safe centavos. |
| retail product | Opening stock, low-stock threshold | Nonnegative; whole pieces or exact supported measured units; explicit zero allowed. |
| retail product | Sack size, sack price | Positive size with measured precision; nonnegative price, zero disables option under existing rule. |
| retail product | Pack/box name, pieces, price | Required option label, positive whole pieces, positive money; retain option constraints. |
| retail product, batch-stock-dialog | Batch number, expiry | Text identifier; required on batch receipt when existing rule requires; optional metadata on product; strict valid calendar date when present. |
| retail product | Barcode aliases | Text list split on existing comma/newline delimiters; 1–128 printable ASCII non-space per code, max 20, case-insensitive uniqueness and SKU conflict rules from product-barcodes.ts. |
| inventory/product-create-modal, screens/main | Legacy SKU/name/category/subcategory, new category, kilo/sack price, sack kg, initial/low stock, batch/expiry, edit price/name/stock, selling quantity, adjustment amount/reason, tender | Same semantic types, preserve legacy domain/precision and recovery; inspect historical exceptions before tightening. |
| inventory/stock-adjustment-dialog, batch-stock-dialog | Quantity, reason/reference | Positive quantity by stock unit; required trimmed reason where current flow requires, preserve batch lot and available-stock checks. |
| inventory/purchase-fields | Supplier selector, total acquisition cost | Optional existing active supplier; blank cost unknown; zero free; positive cost otherwise, 2 decimals. |
| inventory/supplier-dialog | Name, contact, notes | Name required and unique, max 160; contact optional free text max 240; notes optional max 1000 (existing purchasing.ts). |
| inventory/variant-family-dialog | Family name, category, subcategory, attribute name, comma-separated attribute values, default price, per-variant SKU/price/opening/low stock | Required names per existing rules, unique attributes/values, text SKU, positive price, nonnegative integer stock. Preserve variant combination bounds. |
| inventory/recipe-production-dialog | Ingredient search, ingredient quantities, output quantity | Search text; positive unit-specific quantities; positive whole production output. Keep recipe and stock checks. |
| inventory/modifier-editor | Group/choice labels, min/max selections, extra price, ingredient search/quantity | Labels required; nonnegative integers min/max with existing relationship limits; zero extra price allowed; positive ingredient quantity. |
| inventory/serial-manager | Serial list, warranty days, serial search, replacement serial, reason | Existing normalization (trim/uppercase, max 120, no CR/LF/tab); preserve leading zeros; duplicate/availability checks; whole warranty 0–3650; existing replacement reason requirements. |
| inventory/stocktaking-dialog | Search, reason, per-lot counts, serial list | Blank uncounted, zero explicit, nonnegative exact unit count; reason max 240 as existing UI; serial list verification-only. |
| pos/selling-option-dialog | Quantity/value input, serial search and selection | Positive whole pieces or exact scaled measurement; peso amount positive 2 decimals; stock and option constraints; serial count matches selected units. |
| pos/current-order, canonical-pos-screen | Cash tender, optional container label/count/unit price | Money up to 2 decimals; zero where valid settlement permits; sufficient cash; deposit label required max 120, positive whole count and positive money. |
| pos/deposit-dialog | Container label, price, quantity | Same deposit contract; return quantity <= remaining. |
| pos/refund-dialog | Per-line quantity, reason | Positive exact units <= refundable balance; required reason and existing limits; no change to refund calculations or exchange settlement. |
| reports/profit-dialog | From/to, expense day, category, description, amount, void reason | Valid ordered dates; expense not future; category required max 100; optional description max 500; positive money; void reason required max 500. |
| reports/register-dialog | Opening cash, addition/withdrawal, actual cash, reason/note, from/to | Opening/actual nonnegative money; movement positive; required movement reason and discrepancy note when applicable, max 500; valid ordered dates. |
| screens/canonical-reports-screen | Search, from/to | Search text; either date optional, valid if entered, ordered when both present. |
| appearance/appearance-modal | Primary/accent/background/surface/border/text/mutedText | Six-digit HEX with #, preserve existing contrast checks and theme configuration. |
| CSV catalog paths | Supported SKU/name/category/price/stock/metadata columns | Strict row-level validation, existing defaults and format limits; preserve leading zeros and reject duplicates. |
| Backup restore / file and option selectors | JSON/CSV file, template/features, category/status/mode selectors, appearance mode | Not free-text fields; retain file schema/size/identity checks and selection allowlists. No schema change or retroactive rejection of valid historical data. |

## Decisions for implementation approval

- D01: Shared typed input API and validators; incremental migration without global redesign.
- D02: Strict decimal/integer grammar (ASCII digits and period), precision by unit, safe integer range; reject exponent, signs for unsigned fields, commas/group separators and invalid paste instead of stripping. Preserve existing accepted leading zero and whitespace behavior on submission.
- D03: Separate positive, nonnegative, required, optional and blank-as-unknown policies; explicitly preserve stocktake blank vs zero.
- D04: Text/identifier policies reuse current domain constraints; no blanket alphanumeric-only regex. Preserve Unicode names, punctuation, leading zeros and existing serial/barcode rules.
- D05: Keep combined contact fields as text. Telephone/email keyboard only if a dedicated field exists; no schema split.
- D06: Shared date field with validated YYYY-MM-DD, clear and hint; optional date-picker enhancement only if approved, no new dependency now.
- D07: Inline field errors after blur or attempted submit, clear/re-evaluate as corrected, accessible labels and theme-aware error styles; retain form/domain error for cross-field or repository conflicts. Do not disable submission solely in a way that hides errors.
- D08: Maintain existing authoritative domain constraints, preserve current business rules and backup formats, verify manual/CSV parity without changing historical restore rules. New text limits or stricter legacy numeric semantics require explicit approval.
- D09: Test pure validators and form integration across all 13 presets and enabled capabilities; include pasted invalid input, zero/blank, overflow, fractional count, invalid/leap dates, duplicate identifiers, Unicode, scanners and interrupted transactions.
- D10: Work on dev only. No version bump, main merge, dependency addition or APK until final approval.

## Implementation sequence

2. Shared input API and validation utilities, registered regression tests.
3. POS, selling, checkout, deposits and refunds.
4. Inventory, suppliers, purchases, variants, recipes, modifiers, serials, batches, stocktake.
5. Profit, expenses, register and report dates.
6. Setup, settings, appearance, recovery confirmations and supported legacy paths.
7. CSV/write-boundary parity, all-template and capability coverage; test registration.
8. Owner local checks, physical device verification, release preparation only after approval.

Phase 1 is a baseline for approval; implementation has not begun. Remaining audit work during migration includes exact legacy limits, complete call-site inventory of dynamically generated controls, repository validators and runtime testing on actual devices.

## Approval and Phase 2 foundation

D01–D10 approved by owner. Added opt-in semantic input types, typed native keyboard props, field labels/hints/required markers, blur/submit error feedback, and shared strict numeric/text/identifier/date/HEX/confirmation validators. Numeric parsing returns null for an optional blank and uses exact scaled safe integers. Existing forms remain unchanged unless explicitly opted in; the legacy positive quantity parser is retained until workflow migration. No schema, dependency, version, main or APK changes. Regression suite registered; local typecheck/test and physical review remain pending.

## Implementation outcome — Phases 3–8

Phases 3–7 were committed separately on dev. Phase 8 is source review and local acceptance preparation only. All 30 test files are registered in npm test. No automated test, device validation or upgrade verification is claimed. Version stays 1.2.0 / Android versionCode 6; published tag/APK and main unchanged. See [Phase 8 acceptance checklist](phase-8-v1.2.1-validation.md) before release preparation.

## Superseding architecture decisions R01–R08

Phases 9–13 retire the original operational path, including the separate legacy-number validation rule introduced in Phase 6. Historical data and migration compatibility remain; all new numeric inputs use the Universal Engine's unit-aware validation. See [Phase 13 review](phase-13-v1.2.1-engine-retirement.md). No version bump or publication occurred.
