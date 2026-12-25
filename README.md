<p align="center"><img src="assets/brand/symbol.png" alt="UniPOS symbol" width="96" /></p>
<h1 align="center">UniPOS System Platform</h1>
<p align="center"><strong>Your business. Your POS.</strong></p>
<p align="center"><a href="https://github.com/dsaldariega/pos-system-platform/releases">Download Android APK</a> · <a href="CHANGELOG.md">What's new</a></p>

UniPOS is an offline-first, customizable point-of-sale system for small businesses. Designed for Android tablets in landscape orientation, it brings checkout, inventory, sales insights and activity history together in a single application. It supports one configured business at a time, without requiring an account or hosted database.

## Choose a business template

| Template | Selling experience |
| --- | --- |
| General Template | Everyday retail products sold by piece, pack or box |
| AgriVet & Feed Supply | Kilo, sack and peso-value selling |
| Milk Tea & Coffee | Drinks, sizes configured as separate menu items, and snacks |
| Restaurant & Quick Service | Counter-service meals, sides, drinks and desserts |

## Features

- Product grid and compact list layouts, product images and cashier-friendly checkout.
- Product and inventory management, stock adjustments, low-stock indicators and CSV import/export.
- Daily and monthly sales performance, transaction history and activity records.
- Eight theme presets, custom colors, light/dark appearance and business logo customization.
- Sample business setup with approximately two years of synthetic operational history.
- Offline SQLite storage, local backup and restore, and optional backup sharing through the device's share menu.

All amounts use Philippine pesos (PHP). Basic food-service menu selling is available; recipe-based ingredient inventory, modifiers and kitchen tickets are planned, not included in v1.0.0. UniPOS is not a certified fiscal invoicing or payment processing solution.

## Install on Android

1. Open [GitHub Releases](https://github.com/dsaldariega/pos-system-platform/releases).
2. Select v1.0.0 and download its APK attachment.
3. Open the APK on your Android device. Allow installation from that source if Android asks.
4. Launch UniPOS, choose a template and configure your business, or try a sample business.

Download only from the official repository. Keep the existing app installed when updating and back up your data before installing a newer version.

## Your data

Operational records are stored locally on your device. No account or internet connection is required for everyday POS operation. Backups can be exported and shared to a destination of your choice; cloud storage sharing is not automatic synchronization. Keep an independent backup before resetting the app or changing devices. Sample setup creates a local test business; reset it before entering real business records.

## CSV catalog management

Download the template for your selected business from setup or Inventory. Use the supplied headers, unique SKUs, plain numeric prices and UTF-8 CSV. Review imported records and stock quantities before confirming. General and food-service templates use whole-piece stock; AgriVet supports weight-based stock and separate kilo/sack prices. Use the appropriate add or update option for your template.

## Development

Built with Expo, React Native, TypeScript and SQLite. Previously developed as AgriVet POS.

```sh
npm install
npx expo start
npm run check
```

Use Node.js 22.13 or newer. Active development takes place on `dev`; `main` is reserved for stable releases. The production EAS profile produces a signed standalone Android APK for GitHub distribution, not an automatic store submission.

- [Architecture notes](docs/architecture.md)
- [Universal POS architecture](docs/universal-pos-architecture.md)
- [Brand identity](docs/brand-identity.md)
- [Release validation](docs/release-validation.md)
- [Changelog](CHANGELOG.md)

**UniPOS — Your business. Your POS.**
