import {resolveBusinessCapabilities} from "../templates/business-features";
import {writeBusinessFeatures} from "./business-features";
import {replaceProductBarcodes} from "./product-barcodes";
import type {BusinessDefinition} from "../business/types";
import {assertNewBusinessProfile} from "../business/validation";
import {validateAppearance} from "../theme/custom";
import {getOperationalTemplate} from "../templates/registry";
import {assertCatalogCapabilities} from "../templates/catalog-capabilities";
import {validateCatalogDraft,type CatalogDraft} from "./canonical-inventory";
import type {CheckoutDatabase} from "./universal-checkout";
import {recordCatalogChange} from "./catalog-activity";
import {insertUniversalDemoHistory} from "./universal-demo-history";

/** One fresh-business writer for every template; caller owns the transaction. Never upgrades existing records. */
export async function createUniversalBusinessRecords(db:CheckoutDatabase,definition:BusinessDefinition,products:readonly CatalogDraft[]=[],samplePeriod?:{now:Date;days:number}){
 const {profile,configuration}=definition;
 assertNewBusinessProfile(profile);
 const template=getOperationalTemplate(profile.templateId);
 if(template.engine!=="universal"||definition.operationalEngine==="legacy"||configuration.templateVersion!==template.version||configuration.layoutId!=="product-grid")throw Error("Invalid universal setup configuration.");
 validateAppearance(configuration.appearance);
 const caps=resolveBusinessCapabilities(profile.templateId,configuration.features);
 const seen=new Set<string>();
 for(const p of products){
  validateCatalogDraft(p);assertCatalogCapabilities(caps,p);
  if(p.ingredientOnly||p.service&&(!profile.id.startsWith("demo-")||!profile.name.startsWith("DEMO")))throw Error("Create ingredient inventory and services after business setup.");
  const key=p.sku.trim().toLowerCase();if(seen.has(key))throw Error("Duplicate SKU.");seen.add(key);
 }
 if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM business_profiles"))?.n)throw Error("A business already exists.");
 await db.runAsync("INSERT INTO business_profiles(id,name,logo_uri,address,contact,template_id,currency,operational_engine) VALUES(?,?,?,?,?,?,?,'universal')",[profile.id,profile.name.trim(),profile.logoUri,profile.address,profile.contact,profile.templateId,profile.currency]);
 await db.runAsync("INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES(?,?,?,?)",[profile.id,configuration.templateVersion,configuration.layoutId,JSON.stringify(configuration.appearance)]);
 if(configuration.features!==undefined)await writeBusinessFeatures(db,profile.id,configuration.features);
 for(const name of template.defaultCategories)await db.runAsync("INSERT INTO business_categories(business_id,name) VALUES(?,?)",[profile.id,name]);
 for(const [i,p] of products.entries()){
  const id=i+1;
  await db.runAsync("INSERT OR IGNORE INTO business_categories(business_id,name) VALUES(?,?)",[profile.id,p.category.trim()]);
  const category=await db.getFirstAsync<{name:string}>("SELECT name FROM business_categories WHERE business_id=? AND name=? COLLATE NOCASE",[profile.id,p.category.trim()]);
  if(!category)throw Error("Category unavailable.");
  await db.runAsync("INSERT INTO universal_products(business_id,id,sku,name,category,subcategory,image_uri,stock_unit,stock_units,low_stock_units,allow_value_sale,batch_number,expiry_date) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",[profile.id,id,p.sku.trim(),p.name.trim(),category.name,p.subcategory.trim(),p.imageUri,p.stockUnit,p.openingStock,p.lowStock,p.allowValueSale?1:0,p.batchNumber?.trim()||null,p.expiryDate??null]);
  for(const o of p.options)await db.runAsync("INSERT INTO selling_options(business_id,product_id,id,label,stock_unit,stock_per_option,price_centavos,quantity_scale) VALUES(?,?,?,?,?,?,?,?)",[profile.id,id,o.id,o.label,o.stockUnit,o.stockPerOption,o.priceCentavos,o.quantityScale]);
  if(p.service)await db.runAsync("INSERT INTO service_products(business_id,product_id) VALUES(?,?)",[profile.id,id]);
  if(p.openingStock)await db.runAsync("INSERT INTO stock_movements(business_id,product_id,stock_unit,kind,delta,balance_after,reference) VALUES(?,?,?,?,?,?,?)",[profile.id,id,p.stockUnit,profile.id.startsWith("demo-")?"restock":"opening",p.openingStock,p.openingStock,profile.id.startsWith("demo-")?"Sample initial delivery":"setup"]);
  if(p.barcodes!==undefined)await replaceProductBarcodes(db,profile.id,id,p.barcodes);
  await recordCatalogChange(db,profile.id,id,null,"Business setup");
 }
 if(profile.id.startsWith("demo-"))await insertUniversalDemoHistory(db,profile.id,products,samplePeriod?.now,samplePeriod?.days);
}
