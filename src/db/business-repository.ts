import {readBusinessFeatures,saveBusinessFeatures} from "./business-features";
import type {BusinessFeatures} from "../templates/business-features";
import {isPieceTemplate} from "../templates/types";
import {assertTemplateEngine} from "../templates/capabilities";
import type {AvailableTemplateId} from "../templates/types";
import type {RetailProductInput} from "../templates/retail-product";
import { validateAppearance } from "../theme/custom";
import { assertActiveBusiness } from "./business-scope";
import { serializeWrite } from "./write-queue";
import type { NewProduct } from "../templates/agrivet-product";
import { getDb } from "./database";
import type { BusinessDefinition } from "../business/types";
import type { PosLayoutId } from "../layouts/types";
import type { AppearanceConfiguration } from "../theme/types";
import { assertNewBusinessProfile } from "../business/validation";

import type {CatalogDraft} from "./canonical-inventory";
import {createUniversalBusinessRecords} from "./universal-business-setup";
import {agrivetSetupDraft,pieceSetupDraft} from "../templates/setup-catalog";

interface BusinessRow {
  id: string; name: string; logo_uri: string | null;
  address: string | null; contact: string | null;
  template_id: AvailableTemplateId; currency: "PHP"; operational_engine: "legacy"|"universal";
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
  assertTemplateEngine(row.template_id,row.operational_engine);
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
  validateAppearance(appearance);
  return { profile, operationalEngine:row.operational_engine, configuration: { features:await readBusinessFeatures(db,row.id),templateVersion: row.template_version, layoutId: row.layout_id, appearance } };
}

export async function createUniversalBusiness(definition:BusinessDefinition,products:readonly CatalogDraft[]=[]){
 const db=await getDb();
 await serializeWrite(()=>db.withTransactionAsync(async()=>{await createUniversalBusinessRecords(db,definition,products);}));
}

// Source compatibility for callers; neither adapter selects a separate engine.
export async function createBusiness(definition:BusinessDefinition,products:readonly NewProduct[]=[]){
 if(definition.profile.templateId!=="agrivet")throw Error("AgriVet catalog requires AgriVet template.");
 return createUniversalBusiness(definition,products.map(agrivetSetupDraft));
}

export async function saveAppearance(businessId:string,appearance:AppearanceConfiguration){
 validateAppearance(appearance);
 const db=await getDb();await assertActiveBusiness(db,businessId);
 await serializeWrite(async()=>{const result=await db.runAsync("UPDATE business_settings SET appearance_json=? WHERE business_id=?",[JSON.stringify(appearance),businessId]);if(result.changes!==1)throw Error("Business settings unavailable.");});
}
export async function savePosLayout(businessId:string,layout:PosLayoutId){
 if(layout!=="product-grid"&&layout!=="compact-list")throw Error("Invalid POS layout.");
 const db=await getDb();await assertActiveBusiness(db,businessId);
 await serializeWrite(async()=>{const result=await db.runAsync("UPDATE business_settings SET layout_id=? WHERE business_id=?",[layout,businessId]);if(result.changes!==1)throw Error("Business settings unavailable.");});
}

export async function updateBusinessProfile(id:string,fields:{name:string;address:string|null;contact:string|null;logoUri:string|null}){
 if(!fields.name.trim())throw Error("Business name is required.");
 if(id.startsWith("demo-")&&!fields.name.trim().startsWith("DEMO"))throw Error("Demo business names must start with DEMO.");
 const db=await getDb();await assertActiveBusiness(db,id);
 await serializeWrite(async()=>{await db.runAsync("UPDATE business_profiles SET name=?,address=?,contact=?,logo_uri=? WHERE id=?",[fields.name.trim(),fields.address,fields.contact,fields.logoUri,id]);});
}

export async function createRetailBusiness(definition:BusinessDefinition,products:readonly RetailProductInput[]=[]){
 if(!isPieceTemplate(definition.profile.templateId))throw Error("Piece catalog requires a piece template.");
 return createUniversalBusiness(definition,products.map(pieceSetupDraft));
}

export async function updateBusinessFeatures(id:string,features:BusinessFeatures){const db=await getDb();return serializeWrite(()=>saveBusinessFeatures(db,id,features));}
