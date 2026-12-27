/** Initial release: keep existing AgriVet businesses on their original engine. */
export const APP_VERSION="1.0.0";
export const RELEASE_STATUS="Development · v1.1.0 candidate";
export const ENABLE_AGRIVET_UPGRADE=false;
export const RELEASE_NOTES=[
 "Choose General Template, AgriVet, Milk Tea & Coffee or Restaurant & Quick Service, with two years of sample history to explore.",
 "Sell by kilo, sack or peso in AgriVet, by piece, pack and box in General Template, or by menu item in food-service templates.",
 "Manage products, stock, images and bulk CSV imports and exports.",
 "Track sales, stock movements, product and price changes, and daily or monthly performance.",
 "Customize your POS layout, business logo, light or dark theme and optional checkout feedback.",
 "Work offline and export local backups, with optional sharing to cloud storage."
] as const;

/** Candidate notes are separate from the published version until release approval. */
export const NEXT_VERSION="1.1.0";
export const NEXT_RELEASE_NOTES=[
 "Thirteen business presets and sixteen configurable capabilities using one Universal POS engine.",
 "Measured units, product variants, barcode aliases, batches and expiry, recipes, modifiers, kitchen orders and service selling.",
 "Receipt-linked refunds and exchanges, net sales reporting, serialized inventory, warranty replacement and refundable container deposits.",
 "Searchable setup, grouped inventory actions, organized Settings and landscape layout refinements.",
 "Batched sample generation, shared catalog calculations and backup compatibility improvements."
] as const;
