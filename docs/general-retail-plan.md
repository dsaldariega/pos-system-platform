# General Retail implementation scope

Do not mark the template available until all paths support piece-based quantities. Current schema has AgriVet-only template constraint and weight-specific fields. Proposed next phase:

1. Versioned migration to permit general-retail, preserve AgriVet IDs and history, define unit-aware product and sale snapshots, validate all relationships.
2. PIECE selling mode with positive integer quantities and per-item pricing; no kilo, sack or peso-value selling in Retail. Keep shared cart and checkout, PHP centavos, independent AgriVet pricing unchanged.
3. Retail catalog fields: SKU, name, category, optional subcategory, unit price, integer stock and low-stock threshold, optional image. Categories Grocery, Beverages, Household, Personal Care as editable defaults.
4. Template-specific setup, product forms, CSV download/import/update, stock adjustments, product views, receipts, dashboard, reports and activity labels. Do not expose kg or sack fields in Retail.
5. Versioned backup compatibility, fresh restore, reset, and isolated DEMO catalog for Retail. Test upgrade, transactional rollback, unit validation, stock deduction, financial totals and device UI.

This is a design plan only; the template is not operational in the current increment.

## First implementation increment

The isolated retail domain, piece-cart arithmetic and retail CSV parser are implemented using safe integer pieces and centavos. The existing AgriVet cart and schema are unchanged. Retail remains coming-soon until native persistence, shared checkout integration, template-specific product/inventory screens, backup and reset support are implemented. The independent retail domain is a staging boundary, not a second active POS or a claim of shared-controller parity. Default low-stock threshold is 5 pieces; CSV blank stock defaults to zero.
