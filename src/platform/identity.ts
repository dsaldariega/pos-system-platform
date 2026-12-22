/** Installed application identity; not a business profile. */
export const PLATFORM_IDENTITY = {
  name: "UniPOS System Platform",
  shortName: "UniPOS",
  androidPackage: "com.dsaldariega.agrivetpos",
  iosBundleIdentifier: "com.dsaldariega.agrivetpos",
  legacyDatabaseName: "agrivet-pos.db",
} as const;

/** Temporary display identity until business profiles are persisted. */
export const LEGACY_BUSINESS_IDENTITY = {
  name: "AgriVet POS",
  shortName: "Agrivet",
} as const;
