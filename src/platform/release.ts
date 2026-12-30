/** Application release metadata, synchronized with app.json and package.json. */
export const APP_VERSION="1.2.1";
export const RELEASE_STATUS="Input Validation & Reliability Update";
export const RELEASE_NOTES=[
 "Shared field validation across all 13 business templates, with appropriate numeric and text keyboards and inline feedback.",
 "Exact currency and measurement precision, explicit blank/zero handling, identifier preservation, and consistent manual/CSV checks.",
 "One Universal POS operational engine, with the original AgriVet screens and duplicate transaction paths retired.",
 "Dedicated migration and recovery for older installations, retaining supported historical records and backup compatibility.",
 "Expanded validation, startup, architecture and recovery regression coverage, plus a native TextInput type compatibility fix.",
] as const;
