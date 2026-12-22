import type { BusinessProfile } from "./types";
import { isAvailableTemplate } from "../templates/types";
import { BUSINESS_CURRENCY } from "../utils/currency";

export function assertNewBusinessProfile(profile: BusinessProfile): void {
  if (!profile.id.trim() || !profile.name.trim()) {
    throw new Error("Business ID and name are required.");
  }
  if (!isAvailableTemplate(profile.templateId)) {
    throw new Error("This business template is not available.");
  }
  if (profile.currency !== BUSINESS_CURRENCY) {
    throw new Error("Only PHP is supported.");
  }
}

/** Apply at future business update boundaries; not a database constraint yet. */
export function assertBusinessIdentityUnchanged(
  existing: BusinessProfile,
  proposed: BusinessProfile,
): void {
  if (existing.id !== proposed.id) throw new Error("Business ID cannot change.");
  if (existing.templateId !== proposed.templateId) {
    throw new Error("Business template cannot be changed after creation.");
  }
  if (existing.currency !== proposed.currency) {
    throw new Error("Business currency cannot change.");
  }
}
