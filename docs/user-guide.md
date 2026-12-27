# UniPOS v1.1.0 — User guide

This guide covers version 1.1.0. Check Settings → About for the installed version. Older versions may not include these features. Download verified APKs from [GitHub Releases](https://github.com/dsaldariega/pos-system-platform/releases/latest). Verify workflows on a disposable sample business before real use.

## Get started
1. Choose a business name and starting preset. Search the thirteen presets or choose Custom Business.
2. Choose Business Features, layout and appearance. Dependencies are selected automatically. Real setup starts with empty inventory unless you import a supported CSV.
3. Confirm setup. Alternatively generate a synthetic sample business. Sample data is local and must be reset before real setup; back up first if needed.

## Business presets

| Preset | Typical use |
| --- | --- |
| General Template | Everyday retail |
| AgriVet & Feed Supply | Kilo, sack and peso-value sales |
| Milk Tea & Coffee | Drinks, recipes and toppings |
| Restaurant & Quick Service | Menu items and kitchen orders |
| Hardware & Construction Supplies | Pieces, weight, length and volume |
| Grocery & Convenience Store | Packs, barcodes and expiry |
| Pharmacy & Medical Supplies | Medical retail, not prescription dispensing |
| Bakery & Pastry Shop | Ingredients and production |
| Fashion & Apparel | Size and color variants |
| Electronics & Mobile Accessories | Serial inventory and warranties |
| Water Refilling Station | Liter sales and refundable deposits |
| Salon & Barbershop | Services and retail |
| Custom Business | Combine supported capabilities |

## Customize the business

Open Settings → Features, expand a feature group, select capabilities and save. Dependencies are selected automatically. Restoring preset defaults is subject to existing data checks. For example, a feed store can retain kilogram and sack selling while adding piece selling and coffee recipes. The template identity remains unchanged.

Use Settings → Business to update the business name and upload or replace its logo. The navbar displays the business name and uploaded logo, or just the name if no logo exists. Use the sidebar to navigate.

## Daily operations
- **POS:** search by name or SKU, filter categories, switch grid/list. Scan a configured barcode using a keyboard-compatible scanner with Enter. Choose the selling option and quantity, then review the order. Select modifiers or serials when required.
- **Checkout:** enter actual cash, review amount due/change and confirm once. If interrupted, reopen and retry the recovered request; cancel only an uncommitted checkout. A saved order cannot be cancelled as if it never happened.
- **Dashboard:** inspect net and gross sales, refunds, low stock and recent sales. Daily comparison uses the preceding local calendar day; monthly comparison uses the full preceding month. No percentage is shown without a positive comparison baseline.
- **Inventory:** add or edit products with Manage. Set selling unit, price, low-stock threshold and optional photo/metadata. Use Adjust stock for ordinary stock, Batches for tracked lots, and Serial inventory for individually tracked items. Enable variants, recipes, production or modifiers in Business Features when needed.
- **Reports and Activity:** select dates and search; paginate or export CSV. Supplementary reports are under More reports. Refunds use original receipt lines; exchanges apply validated credit to a replacement cart. Refund eligibility and restocking depend on the product and prior returns. Review all cash movements before confirming.

## Specialized workflows
- Recipes and production: create ingredients, define quantities in a recipe, and produce finished stock or enable made-to-order. Checkout deducts eligible ingredients. Ingredient-only products are not sold directly.
- Kitchen: paid food tickets progress from Received to Preparing, Ready and Completed. Refunds do not automatically cancel preparation.
- Batches: receive and deduct tracked lots; expired lots are excluded from eligible checkout stock. Follow actual expiry dates and use stock adjustments for wastage.
- Serials: enroll existing individual units, receive unique serials, select at checkout, and look up warranties in Reports. A same-product warranty replacement consumes one available unit; repeat claims against replacement units and warranty transfers are not supported.
- Deposits: issue or return refundable container deposits separately in Reports, or collect a deposit with checkout. Deposits are liabilities, not sales; record cash only when exchanged. Physical containers are not automatically tracked.
- Services: no physical inventory deduction. Appointment scheduling and staff commissions are not included.

## Settings and data safety
Settings sections: Business, Features, Checkout, Backup and About. Customize enabled features without resetting the template. The app rejects disabling capabilities that existing records require. Back up before upgrade, restore or reset. Export JSON, keep a separate copy outside the app, verify the file can be restored on a disposable installation, and retain the original backup. Do not delete the installed app to update. Manual cloud sharing is not synchronization.

CSV imports use the supplied format. Preserve SKU and barcode leading zeros. Mixed-unit CSV and barcode-alias CSV import/export are not supported; use JSON for complete backups. Restore is restricted by business identity and engine compatibility; an older AgriVet backup may require the supported normalization path. Do not bypass a pending checkout or recovery error. Large backups and native scanner behavior require device validation.

## Update from v1.0.0

1. Resolve pending checkout and export a JSON backup to a separate location.
2. Install the verified v1.1.0 APK over the existing app. Do not uninstall or reset.
3. Check Settings → About for version 1.1.0.
4. Verify product balances, receipt history, photos and settings. For existing AgriVet businesses, verify the universal migration and retain the recovery backup.
5. If the upgrade is paused, resolve the issue before making further sales. Do not reset to force an upgrade.

## Support and limits
UniPOS is a local cash POS, not a regulated dispensing, medical record, payment gateway or certified fiscal invoicing system. See [release validation](release-validation.md) for outstanding checks.
