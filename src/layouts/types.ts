export const POS_LAYOUT_IDS = ["product-grid", "compact-list"] as const;
export type PosLayoutId = (typeof POS_LAYOUT_IDS)[number];
// Compact List is approved for the initial release but not implemented in Phase 2A.
export const DEFAULT_POS_LAYOUT_ID: PosLayoutId = "product-grid";
