# Phase 7 — validation parity and regression coverage

- Shared strict numeric grammar for retail CSV, canonical AgriVet CSV, stocktake and manual inputs; legacy CSV keeps existing decimal precision. Canonical imports validate original text before conversion. Supported headers, default add stock and explicit update stock remain unchanged.
- Barcode/serial lists use existing domain normalizers at UI validation and write boundaries. Leading zeros, separators, case rules, uniqueness and enrollment counts retained.
- Optional trimmed expiry values are distinguished from strict report dates; disabled sack-size input does not report errors for unused data.
- Regression tests registered for all 13 preset defaults and full configurable feature set, catalog write rules, measured units, CSV parity, identifiers, zero/blank, legacy precision and settlement. These are source definitions, not evidence of passing runtime tests.
- No schema/backup, pricing formula, dependency or release metadata changes. Runtime/template device matrix and final local check remain owner verification gates.
