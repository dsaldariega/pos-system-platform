<p align="center">
  <img src="assets/brand/readme-launch.svg" alt="Officially introducing UniPOS System Platform — Your business. Your POS. 13 business templates, 16 configurable capabilities, one Universal POS." width="900" />
</p>

<h1 align="center">UniPOS System Platform</h1>
<p align="center"><strong>Your business. Your POS.</strong></p>
<p align="center">
  <a href="https://github.com/dsaldariega/pos-system-platform/releases/latest"><strong>Download Android APK</strong></a> &nbsp;·&nbsp;
  <a href="docs/user-guide.md">User Guide</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changelog</a>
</p>

UniPOS is an offline-first, customizable point-of-sale application for small businesses. Choose a business preset, combine supported capabilities, and personalize the system with your own business name, logo and colors. Designed primarily for Android tablets, with landscape mobile support. Built with Expo, React Native, TypeScript and SQLite; one configured business at a time, PHP only, no required account or hosted database.

**Latest published release:** [UniPOS v1.2.0 — Business Productivity & Accessibility Update](https://github.com/dsaldariega/pos-system-platform/releases/tag/v1.2.0), published December 28, 2026.

**Prepared release:** v1.2.1 — Input Validation & Reliability Update. Android production APK and GitHub publication pending. See [v1.2.1 release notes](docs/release-notes/v1.2.1.md).

## Application showcase

Actual UniPOS v1.1.0 screenshots from an Android device (previous release; newer layouts and validation controls may differ). Operational screens use synthetic sample business data.

<p align="center">
  <img src="docs/screenshots/v1.1.0/pos-light.jpg" alt="Point of sale with a populated cart in light mode" width="850" />
</p>

| Light mode checkout | Dark mode POS |
| --- | --- |
| <img src="docs/screenshots/v1.1.0/checkout-light.jpg" alt="Cash checkout and change calculation" width="420" /> | <img src="docs/screenshots/v1.1.0/pos-dark.jpg" alt="Product grid and order panel in dark mode" width="420" /> |
| **Dashboard** | **Inventory** |
| <img src="docs/screenshots/v1.1.0/dashboard-dark.jpg" alt="Sales dashboard in dark mode" width="420" /> | <img src="docs/screenshots/v1.1.0/inventory-light.jpg" alt="Inventory records in light mode" width="420" /> |
| **Business templates** | **Business Features** |
| <img src="docs/screenshots/v1.1.0/business-templates.jpg" alt="Business template selection during setup" width="420" /> | <img src="docs/screenshots/v1.1.0/business-features.jpg" alt="Configurable business features" width="420" /> |

<details>
<summary>View sales history</summary>
<p align="center"><img src="docs/screenshots/v1.1.0/reports-dark.jpg" alt="Sales history in dark mode" width="850" /></p>
</details>

## Business presets

| Template | Primary capabilities |
| --- | --- |
| General Template | Pieces, packs, measured units, variants |
| AgriVet & Feed Supply | Kilo, sack, peso-value selling |
| Milk Tea & Coffee | Recipes, toppings, kitchen orders |
| Restaurant & Quick Service | Menu items, preparation, modifiers |
| Hardware & Construction Supplies | Pieces, packs, weight, meters, liters |
| Grocery & Convenience Store | Barcodes, packs, batch expiry |
| Pharmacy & Medical Supplies | Retail supplies, batches and expiry |
| Bakery & Pastry Shop | Recipes, production, stock adjustments |
| Fashion & Apparel | Size/color variants and exchanges |
| Electronics & Mobile Accessories | Serial tracking and warranty replacement |
| Water Refilling Station | Liters, container deposits and returns |
| Salon & Barbershop | Non-stock services and retail products |
| Custom Business | Choose supported capabilities |

In v1.2.1, all businesses operate through the Universal POS Engine. AgriVet is a preset with shared weight-selling capabilities, not a separate operational engine. Older installations use snapshot-backed conversion; blocked upgrades open a dedicated recovery screen rather than the original POS. Historical records and supported backup conversion remain available. Business Features can customize a preset during setup or later in Settings. Incompatible changes are rejected when existing records depend on a feature.

## Make it your own

Choose a starting template, then customize compatible capabilities in **Settings → Features** without resetting the business. Dependencies are enabled automatically. Disabling a feature is blocked when existing data requires it.

| Feature group | Configurable capabilities |
| --- | --- |
| Selling and inventory | Pieces, packs/boxes, kilogram, sack, peso-value, meter, liter, batch/expiry, variants, barcode aliases/scanner |
| Food and preparation | Recipes/production, modifiers/toppings, kitchen orders |
| Additional operations | Services, serial numbers/warranties, container deposits/returns |

Your uploaded business logo and name appear in the shared navbar; the sidebar is dedicated to navigation.

## What's new in v1.2.1

- Shared field validation across all 13 business templates, with appropriate numeric and text keyboards and inline feedback.
- Exact currency and measurement precision, explicit blank/zero handling, identifier preservation, and consistent manual/CSV checks.
- One Universal POS operational engine, with the original AgriVet screens and duplicate transaction paths retired.
- Dedicated migration and recovery for older installations, retaining supported historical records and backup compatibility.
- Expanded validation, startup, architecture and recovery regression coverage, plus a native TextInput type compatibility fix.

See the [changelog](CHANGELOG.md) for previous releases.

## Core features

- Product grid/list, images, SKU and barcode aliases (keyboard/HID scanner), stock adjustments and CSV import/export.
- Piece, pack, kilo, sack, peso, meter and liter selling; variants, batches and FEFO; recipe production and made-to-order ingredients; modifiers and paid kitchen tickets.
- Cash checkout, refund and exchange settlement, separate refundable container liabilities, serial inventory and same-product warranty replacements.
- Gross/refund/net sales, calendar-day comparisons, reports and Activity; 10/20/30-row tables.
- Appearance presets, custom colors, light/dark, logo and optional feedback.
- Synthetic sample business with approximately two years of history; no automatic seeding of real businesses.
- Local JSON backup and restore with optional manual cloud-file sharing.

## Install and update

Download the latest published Android APK from [GitHub Releases](https://github.com/dsaldariega/pos-system-platform/releases/latest). Download `UniPOS-v1.2.0.apk` from the release Assets section. Keep the existing app installed when updating. Export an independent backup first. Do not uninstall or reset to force an upgrade.

Version 1.2.1 uses Android versionCode 7 and the same application identity and database schema. The production APK is not yet published; until then, the latest downloadable release remains v1.2.0. See [release validation](docs/release-validation.md) for verification and update safeguards.

## Data and limitations

Operational data stays on the device. Backup sharing is manual, not automatic cloud sync. A sample business is a disposable configured business, not an isolated demo workspace; back it up if needed and reset before real setup. Full JSON backups retain supported business records, while CSV is a catalog/report interchange format, not a full backup. Mixed-unit CSV, native camera scanning, regulated prescription dispensing, patient records, multiple payment methods, discounts/promotions, customer profiles, payment processing, certified fiscal invoicing, multi-device kitchen displays and scheduling are outside this release. Warranty replacements are limited to the supported same-product workflow; deposits do not track physical containers.

## Development

Use Node.js 22.13+ or Node 24, then run:

```sh
npm install
npm run check
```

All development on dev; main is stable. Production APK packaging and version changes require explicit release approval. See [user guide](docs/user-guide.md), [architecture](docs/universal-pos-architecture.md), [release checklist](docs/release-checklist.md) and [changelog](CHANGELOG.md).

**UniPOS — Your business. Your POS.**
