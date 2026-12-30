# Phase 2 — shared input foundation

Approved D01–D10. Source-only development on dev; v1.2.0 metadata retained.

- `src/utils/input-validation.ts`: pure validators and exact numeric conversion, optional blank/null, zero policies, scaled integer bounds, field validation and ordered date ranges. Pattern validation is opt-in; generic text preserves valid Unicode and punctuation.
- `src/components/ui.tsx`: compatible Input API; opt-in rule, inputKind, label, required, hint, error, submitted, onBlur and inputRef. Rules derive keyboard semantics, errors appear on blur or submit, the draft remains unchanged, and existing forms retain default styling/keyboard. Native truncation is deliberately not applied; validate maximum lengths on submission.
- Three existing dynamic keyboard helpers receive union type annotations only.
- New pure regression tests registered in npm test.

## Adoption pattern for later phases

Keep each form's raw string state. Define a FieldRule per field and use validateFields on submission, setting submitted=true even when invalid. Use parseRequiredNumericInput or parseNumericInput only after validation, then existing authoritative business checks. For cross-field errors pass the field-specific error prop. Use inputRef to focus the first invalid field when practical. For open-ended report dates use validateDateRange; keep text entry with YYYY-MM-DD hints, no picker dependency. Keep combined contact fields as text. Do not automatically normalize or truncate user drafts.

Existing parseScaledInput and write boundaries are not migrated yet; no changed financial or inventory calculations. Subsequent phases implement rule adoption, submit/focus behavior, CSV parity and cross-template verification. Automated tests and device rendering have not been run by the source editor.
