import { getDb } from "./database";
import type { BusinessDefinition } from "../business/types";
import type { PosLayoutId } from "../layouts/types";
import type { AppearanceConfiguration } from "../theme/types";
import { assertNewBusinessProfile } from "../business/validation";

interface BusinessRow {
  id: string; name: string; logo_uri: string | null;
  address: string | null; contact: string | null;
  template_id: "agrivet"; currency: "PHP";
  template_version: number | null; layout_id: PosLayoutId | null;
  appearance_json: string | null;
}

/** Phase 2B exposes one active business only. Creation is deferred to onboarding. */
export async function getBusinessDefinition(): Promise<BusinessDefinition | null> {
  const db = await getDb();
  const rows = await db.getAllAsync<BusinessRow>(
    "SELECT b.*,s.template_version,s.layout_id,s.appearance_json FROM business_profiles b LEFT JOIN business_settings s ON s.business_id=b.id LIMIT 2"
  );
  if (!rows.length) return null;
  if (rows.length !== 1) throw new Error("Multiple businesses are not supported yet.");
  const row = rows[0];
  if (row.template_version === null || !row.layout_id || !row.appearance_json) {
    throw new Error("Business configuration is incomplete.");
  }
  const profile = {
    id: row.id, name: row.name, logoUri: row.logo_uri,
    address: row.address, contact: row.contact,
    templateId: row.template_id, currency: row.currency,
  };
  assertNewBusinessProfile(profile);
  const appearance = JSON.parse(row.appearance_json) as AppearanceConfiguration;
  return { profile, configuration: { templateVersion: row.template_version, layoutId: row.layout_id, appearance } };
}
