import {recordCatalogChange} from "./catalog-activity";
import {isPieceTemplate} from "../templates/types";
import {insertDemoRetailHistory} from "./demo-retail-history";
import {insertDemoHistory} from "./demo-history-repository";
import {assertTemplateEngine} from "../templates/capabilities";
import type {AvailableTemplateId} from "../templates/types";
import {validateRetailProduct,type RetailProductInput} from "../templates/retail-product";
import {THEME_PRESETS} from "../theme/types";
import { validateAppearance } from "../theme/custom";
import { assertActiveBusiness } from "./business-scope";
import { serializeWrite } from "./write-queue";
import { getOperationalTemplate } from "../templates/registry";
import { insertCatalog } from "./catalog-repository";
import type { NewProduct } from "../templates/agrivet-product";
import { getDb } from "./database";
import type { BusinessDefinition } from "../business/types";
import type { PosLayoutId } from "../layouts/types";
import type { AppearanceConfiguration } from "../theme/types";
import { assertNewBusinessProfile } from "../business/validation";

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
  return { profile, operationalEngine:row.operational_engine, configuration: { templateVersion: row.template_version, layoutId: row.layout_id, appearance } };
}

export async function createBusiness(definition:BusinessDefinition, products:readonly NewProduct[] = []):Promise<void>{
  const {profile,configuration}=definition;
  if(profile.templateId!=="agrivet")throw Error("Use Retail business setup.");
  assertNewBusinessProfile(profile);
  const template=getOperationalTemplate(profile.templateId);
  if(configuration.templateVersion!==template.version || configuration.layoutId!=="product-grid")throw Error("Unsupported initial configuration.");
  if(!["light","dark"].includes(configuration.appearance.mode)||!(THEME_PRESETS as readonly string[]).includes(configuration.appearance.preset))throw Error("Unsupported initial appearance.");
  const db=await getDb();
  await serializeWrite(()=>db.withTransactionAsync(async()=>{
    if((await db.getFirstAsync<{count:number}>("SELECT COUNT(*) count FROM business_profiles"))?.count)throw Error("A business already exists.");
    await db.runAsync("INSERT INTO business_profiles(id,name,logo_uri,address,contact,template_id,currency) VALUES(?,?,?,?,?,?,?)",[profile.id,profile.name.trim(),profile.logoUri,profile.address,profile.contact,profile.templateId,profile.currency]);
    await db.runAsync("INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES(?,?,?,?)",[profile.id,configuration.templateVersion,configuration.layoutId,JSON.stringify(configuration.appearance)]);
    for(const category of template.defaultCategories)await db.runAsync("INSERT INTO business_categories(business_id,name) VALUES(?,?)",[profile.id,category]);
    await insertCatalog(db,profile.id,products);
    if(profile.id.startsWith("demo-"))await insertDemoHistory(db,profile.id,products);
  }));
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
 const {profile,configuration}=definition;assertNewBusinessProfile(profile);
 if(!isPieceTemplate(profile.templateId)||configuration.templateVersion!==1||configuration.layoutId!=="product-grid")throw Error("Invalid Retail configuration.");
 validateAppearance(configuration.appearance);
 for(const p of products){validateRetailProduct(p);if(p.unitPriceCentavos<=0)throw Error("Retail prices must be positive.");}
 const db=await getDb();await serializeWrite(()=>db.withTransactionAsync(async()=>{
 if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM business_profiles"))?.n)throw Error("A business already exists.");
 await db.runAsync("INSERT INTO business_profiles(id,name,logo_uri,address,contact,template_id,currency,operational_engine) VALUES(?,?,?,?,?,?,?,'universal')",[profile.id,profile.name.trim(),profile.logoUri,profile.address,profile.contact,profile.templateId,profile.currency]);
 await db.runAsync("INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES(?,?,?,?)",[profile.id,1,configuration.layoutId,JSON.stringify(configuration.appearance)]);
 for(const name of getOperationalTemplate(profile.templateId).defaultCategories)await db.runAsync("INSERT INTO business_categories(business_id,name) VALUES(?,?)",[profile.id,name]);
 for(const [i,p] of products.entries()){
 const id=i+1;await db.runAsync("INSERT OR IGNORE INTO business_categories(business_id,name) VALUES(?,?)",[profile.id,p.category.trim()]);
 await db.runAsync("INSERT INTO universal_products(business_id,id,sku,name,category,subcategory,image_uri,stock_unit,stock_units,low_stock_units) VALUES(?,?,?,?,?,?,?,'piece',?,?)",[profile.id,id,p.sku.trim(),p.name.trim(),p.category.trim(),p.subcategory,p.imageUri,p.stockPieces,p.lowStockPieces]);
 await db.runAsync("INSERT INTO selling_options(business_id,product_id,id,label,stock_unit,stock_per_option,price_centavos,quantity_scale) VALUES(?,?,'piece','Piece','piece',1,?,1)",[profile.id,id,p.unitPriceCentavos]);
 if(p.stockPieces)await db.runAsync("INSERT INTO stock_movements(business_id,product_id,stock_unit,kind,delta,balance_after,reference) VALUES(?,?,'piece','opening',?,?,'setup')",[profile.id,id,p.stockPieces,p.stockPieces]);
 await recordCatalogChange(db,profile.id,id,null,"Business setup");
 }
 if(profile.id.startsWith("demo-"))await insertDemoRetailHistory(db,profile.id,products);
 }));
}
