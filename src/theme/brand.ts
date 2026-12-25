/** Fixed UniPOS platform identity, independent of persisted business themes. */
export const BRAND={
 name:"UniPOS",
 fullName:"UniPOS System Platform",
 tagline:"Your business. Your POS.",
 emerald:"#064E3B",
 forest:"#0A3D2F",
 mint:"#22C58B",
 middle:"#087F5B",
 inverseMiddle:"#64DDB3",
 white:"#FFFFFF",
 offWhite:"#F4F8F6",
 lightTint:"#DDF4EB",
 lightBorder:"#D9E3DE",
 darkSurface:"#121513",
} as const;
/** Light-background wordmarks use a deeper accent for legibility. */
export const BRAND_PRESENTATION={
 light:{background:BRAND.offWhite,wordmark:BRAND.emerald,accent:BRAND.middle},
 dark:{background:BRAND.forest,wordmark:BRAND.white,accent:BRAND.mint},
} as const;
