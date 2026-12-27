import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import {resolveBusinessCapabilities,validateBusinessFeatures,type BusinessFeatures} from "../templates/business-features";
import {validateModifierGroups} from "../domain/preparation";
import {assertCatalogCapabilities} from "../templates/catalog-capabilities";
import type {StockUnit,SellingOption} from "../domain/selling";
export async function createBusinessFeatureSchema(db:MigrationDatabase){await db.execAsync("CREATE TABLE IF NOT EXISTS business_features(business_id TEXT PRIMARY KEY NOT NULL REFERENCES business_profiles(id),features_json TEXT NOT NULL)");}
export async function readBusinessFeatures(db:CheckoutDatabase,b:string):Promise<BusinessFeatures|undefined>{const row=await db.getFirstAsync<{features_json:string}>("SELECT features_json FROM business_features WHERE business_id=?",[b]);return row?validateBusinessFeatures(JSON.parse(row.features_json)):undefined;}
export async function readBusinessCapabilities(db:CheckoutDatabase,b:string){const p=await db.getFirstAsync<{template_id:string}>("SELECT template_id FROM business_profiles WHERE id=?",[b]);if(!p)throw Error("Business unavailable.");return resolveBusinessCapabilities(p.template_id,await readBusinessFeatures(db,b));}
export async function writeBusinessFeatures(db:CheckoutDatabase,b:string,features:BusinessFeatures){await db.runAsync("INSERT INTO business_features(business_id,features_json) VALUES(?,?) ON CONFLICT(business_id) DO UPDATE SET features_json=excluded.features_json",[b,JSON.stringify(validateBusinessFeatures(features))]);}
export async function saveBusinessFeatures(db:CheckoutDatabase,b:string,input:BusinessFeatures){
 const features=validateBusinessFeatures(input);
 await db.execAsync("BEGIN IMMEDIATE");try{
 const p=await db.getFirstAsync<{template_id:string;operational_engine:string}>("SELECT template_id,operational_engine FROM business_profiles WHERE id=?",[b]);if(!p||p.operational_engine!=="universal")throw Error("Universal business required.");
 if(await db.getFirstAsync("SELECT business_id FROM pending_checkouts WHERE business_id=?",[b]))throw Error("Resolve pending checkout first.");
 const caps=resolveBusinessCapabilities(p.template_id,features);
 const products=await db.getAllAsync<{id:number;name:string;stock_unit:StockUnit;allow_value_sale:number;batch_number:string|null;expiry_date:string|null;service:number;ingredient:number}>("SELECT p.*,EXISTS(SELECT 1 FROM service_products s WHERE s.business_id=p.business_id AND s.product_id=p.id) service,EXISTS(SELECT 1 FROM ingredient_products i WHERE i.business_id=p.business_id AND i.product_id=p.id) ingredient FROM universal_products p WHERE p.business_id=?",[b]);
 const options=await db.getAllAsync<{product_id:number;id:string;label:string;stock_unit:StockUnit;stock_per_option:number;price_centavos:number;quantity_scale:number}>("SELECT * FROM selling_options WHERE business_id=?",[b]);
 const grouped=new Map<number,SellingOption[]>();for(const o of options){const list=grouped.get(o.product_id)??[];list.push({id:o.id,label:o.label,stockUnit:o.stock_unit,stockPerOption:o.stock_per_option,priceCentavos:o.price_centavos,quantityScale:o.quantity_scale});grouped.set(o.product_id,list);}
 for(const p of products){try{assertCatalogCapabilities(caps,{service:!!p.service,ingredientOnly:!!p.ingredient,stockUnit:p.stock_unit,options:grouped.get(p.id)??[],allowValueSale:!!p.allow_value_sale,batchNumber:p.batch_number,expiryDate:p.expiry_date});}catch(e){throw Error(p.name+": "+(e instanceof Error?e.message:String(e)));}}
 const guards:[boolean,string,string][]=[[caps.batchExpiry,"batch_tracking","Batch tracking"],[caps.variants,"variant_families","Variants"],[caps.recipeInventory,"production_runs","Production"],[caps.recipeInventory,"made_to_order_products","Made-to-order"],[caps.barcode,"product_barcodes","Barcodes"],[caps.serials,"serial_configs","Serial inventory"],[caps.deposits,"container_deposits","Deposits"],[caps.kitchen,"kitchen_orders","Kitchen orders"]];
 for(const [enabled,table,label] of guards)if(!enabled&&await db.getFirstAsync("SELECT business_id FROM "+table+" WHERE business_id=? LIMIT 1",[b]))throw Error(label+" cannot be disabled while records depend on it.");
 const preparation=await db.getAllAsync<{recipe_json:string|null;modifiers_json:string}>("SELECT recipe_json,modifiers_json FROM product_preparation WHERE business_id=?",[b]);
 if(!caps.recipeInventory&&preparation.some(r=>r.recipe_json!==null))throw Error("Existing recipes require recipe inventory.");
 if(!caps.recipeInventory){for(const row of await db.getAllAsync<{product_id:number;modifiers_json:string}>("SELECT product_id,modifiers_json FROM product_preparation WHERE business_id=?",[b]))if(validateModifierGroups(JSON.parse(row.modifiers_json),row.product_id).some(g=>g.choices.some(c=>c.ingredients?.length)))throw Error("Existing ingredient-linked modifiers require recipe inventory.");}
 if(!caps.modifiers&&preparation.some(r=>r.modifiers_json!=="[]"))throw Error("Existing modifiers require modifier support.");
 if(!caps.recipeInventory&&await db.getFirstAsync("SELECT business_id FROM modifier_consumptions WHERE business_id=? LIMIT 1",[b]))throw Error("Historical ingredient consumption requires recipe inventory.");
 await writeBusinessFeatures(db,b,features);await db.execAsync("COMMIT");return features;
 }catch(e){try{await db.execAsync("ROLLBACK");}catch{}throw e;}
}
