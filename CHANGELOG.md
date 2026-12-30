# Changelog

## 1.2.1 — Input Validation & Reliability Update (December 30, 2026)

- Shared field validation across all 13 business templates, with appropriate numeric and text keyboards and inline feedback.
- Exact currency and measurement precision, explicit blank/zero handling, identifier preservation, and consistent manual/CSV checks.
- One Universal POS operational engine, with the original AgriVet screens and duplicate transaction paths retired.
- Dedicated migration and recovery for older installations, retaining supported historical records and backup compatibility.
- Expanded validation, startup, architecture and recovery regression coverage, plus a native TextInput type compatibility fix.
- Preserve the existing financial and inventory rules, including established AgriVet selling behavior; reject malformed new input instead of silently rounding or stripping characters.

**Availability:** [Android APK, version 1.2.1 (7)](https://github.com/dsaldariega/pos-system-platform/releases/tag/v1.2.1). Production build completed and stable release published December 30, 2026.

## 1.2.0 — Business Productivity & Accessibility Update (December 28, 2026)

- Automatic digital PDF receipts with manual sharing and folder export.
- Supplier directory, purchase history, inventory costing, and profit and expense reports.
- Cash register sessions with cash movements, reconciliation, and period PDF/CSV reports.
- Durable held orders and stocktake reconciliation with backup support.
- Richer sample businesses, Philippine-time records, tappable report rows, and more readable landscape layouts.
- Improve backup and recovery handling; retain supported older backup formats. Unknown costs remain incomplete rather than zero.
- Improve appearance, responsive dashboard cards, single-line filters and shared typography.

**Availability:** [Android APK, version 1.2.0 (6)](https://github.com/dsaldariega/pos-system-platform/releases/tag/v1.2.0). Production build completed and stable release published December 28, 2026.

## 1.1.0 — Universal Expansion Update (December 27, 2026)

- Expand from four to thirteen business presets, with sixteen configurable Business Features.
- Use one universal engine for new businesses and snapshot-backed AgriVet cutover with read-only historical records.
- Add measured selling, variants, batches/expiry, recipes, production, modifiers, kitchen orders and service sales.
- Add refunds, exchanges, net sales, barcode aliases, serials, warranties and container deposits.
- Simplify setup, Settings, inventory actions, business-branded navbar and landscape layouts; batch sample generation and receipt queries.
- Preserve supported legacy and current backup formats; add regression definitions and release validation checklist.

**Availability:** [Android APK, version 1.1.0 (5)](https://github.com/dsaldariega/pos-system-platform/releases/tag/v1.1.0). Production build from main completed; owner confirmed installation. Full device and upgrade validation is not independently documented.

## 1.0.0 — Initial release (December 25, 2026)

- Choose General, AgriVet, Milk Tea & Coffee or Restaurant & Quick Service, with approximately two years of sample history to explore.
- Sell by kilo, sack or peso in AgriVet, by piece, pack and box in General, or by menu item in food-service templates.
- Manage products, stock, images and bulk CSV imports and exports.
- Track sales, stock movements, product and price changes, and daily or monthly performance.
- Customize POS layout, business logo, light or dark theme and optional checkout feedback.
- Work offline and export local backups, with optional sharing to cloud storage.
- Official UniPOS branding, Android launcher icon and light/dark splash screens.

**Availability:** Android APK through [GitHub Releases](https://github.com/dsaldariega/pos-system-platform/releases). One configured business at a time. Food-service templates support basic menu sales; ingredient recipes, modifiers and kitchen tickets are planned.

Existing AgriVet records remain supported without requiring a data conversion.
