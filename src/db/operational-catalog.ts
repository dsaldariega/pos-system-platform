import {parseRecipe} from "./preparation";
import {validateModifierGroups,type ModifierGroup,type Recipe} from "../domain/preparation";
import {stockScale} from "../domain/selling";
import type {LotRow} from "./batch-inventory";
import {localDateKey} from "../features/pos/report-period";
import type {CheckoutDatabase} from "./universal-checkout";
import type {SellingOption,StockUnit} from "../domain/selling";
import {readEngine} from "./engine-selection";
export type OperationalProduct={barcodes?:readonly string[];serialTracking?:{warrantyDays:number;available:readonly string[]};service?:boolean;madeToOrder?:boolean;recipe?:Recipe|null;ingredientAvailability?:Readonly<Record<number,number>>;ingredientOnly?:boolean;modifiers?:readonly ModifierGroup[];lots?:readonly LotRow[];variantFamily?:{id:number;name:string;attributes:Readonly<Record<string,string>>};id:number;sku:string;name:string;category:string;subcategory:string;imageUri:string|null;batchNumber?:string|null;expiryDate?:string|null;stockUnit:StockUnit;stockQuantity:number;lowStockQuantity:number;quantityScale:number;allowValueSale:boolean;options:readonly SellingOption[]};
type CanonicalRow={id:number;sku:string;name:string;category:string;subcategory:string;image_uri:string|null;batch_number:string|null;expiry_date:string|null;stock_unit:StockUnit;stock_units:number;low_stock_units:number;allow_value_sale:number};
type OptionRow={product_id:number;id:string;label:string;stock_unit:StockUnit;stock_per_option:number;price_centavos:number;quantity_scale:number};
/** Canonical catalog read adapter for future shared UI; never falls back to legacy stock. */
export async function readCanonicalCatalog(db:CheckoutDatabase,businessId:string):Promise<OperationalProduct[]>{
 if(await readEngine(db,businessId)!=="universal")throw Error("Canonical catalog is not active.");
 const products=await db.getAllAsync<CanonicalRow>("SELECT id,sku,name,category,subcategory,image_uri,batch_number,expiry_date,stock_unit,stock_units,low_stock_units,allow_value_sale FROM universal_products WHERE business_id=? AND archived=0 ORDER BY name COLLATE NOCASE",[businessId]);
 const options=await db.getAllAsync<OptionRow>("SELECT product_id,id,label,stock_unit,stock_per_option,price_centavos,quantity_scale FROM selling_options WHERE business_id=? ORDER BY product_id,id",[businessId]);
 const variants=await db.getAllAsync<{product_id:number;family_id:number;family_name:string;attributes_json:string}>("SELECT m.product_id,m.family_id,f.name family_name,m.attributes_json FROM variant_members m JOIN variant_families f ON f.business_id=m.business_id AND f.id=m.family_id WHERE m.business_id=?",[businessId]);
 const familyByProduct=new Map(variants.map(v=>[v.product_id,{id:v.family_id,name:v.family_name,attributes:JSON.parse(v.attributes_json) as Record<string,string>}]));
 const tracked=await db.getAllAsync<{product_id:number}>("SELECT product_id FROM batch_tracking WHERE business_id=?",[businessId]);
 const lots=await db.getAllAsync<LotRow&{product_id:number}>("SELECT product_id,id,batch_number,expiry_date,received_at,quantity FROM stock_lots WHERE business_id=? ORDER BY product_id,id",[businessId]);
 const lotsByProduct=new Map<number,LotRow[]>(tracked.map(p=>[p.product_id,[]]));
 for(const {product_id,...lot} of lots){const list=lotsByProduct.get(product_id);if(!list)throw Error("Unexpected untracked lot.");list.push(lot);}
 for(const p of products){const list=lotsByProduct.get(p.id);if(list&&list.reduce((n,l)=>n+l.quantity,0)!==p.stock_units)throw Error("Batch stock does not reconcile with inventory.");}
 const configurations=await db.getAllAsync<{product_id:number;recipe_json:string|null;modifiers_json:string}>("SELECT product_id,recipe_json,modifiers_json FROM product_preparation WHERE business_id=?",[businessId]);
 const modifiers=new Map(configurations.map(v=>[v.product_id,validateModifierGroups(JSON.parse(v.modifiers_json),v.product_id)]));
 const ingredientRows=await db.getAllAsync<{product_id:number}>("SELECT product_id FROM ingredient_products WHERE business_id=?",[businessId]);
 const ingredientIds=new Set(ingredientRows.map(row=>row.product_id));
 const serviceRows=await db.getAllAsync<{product_id:number}>("SELECT product_id FROM service_products WHERE business_id=?",[businessId]);
 const serviceIds=new Set(serviceRows.map(p=>p.product_id));
 const madeRows=await db.getAllAsync<{product_id:number}>("SELECT product_id FROM made_to_order_products WHERE business_id=?",[businessId]);
 const madeIds=new Set(madeRows.map(p=>p.product_id));
 const recipes=new Map(configurations.map(p=>[p.product_id,parseRecipe(p.recipe_json,p.product_id)]));
 const today=localDateKey(new Date()),rawAvailable=new Map<number,number>();
 for(const p of products)if(ingredientIds.has(p.id)){const lots=lotsByProduct.get(p.id);rawAvailable.set(p.id,lots?lots.reduce((n,l)=>n+(l.expiry_date===null||l.expiry_date>=today?l.quantity:0),0):p.expiry_date&&p.expiry_date<today?0:p.stock_units);}
 const serialConfigs=await db.getAllAsync<{product_id:number;warranty_days:number}>("SELECT product_id,warranty_days FROM serial_configs WHERE business_id=?",[businessId]);
 const serialUnits=await db.getAllAsync<{product_id:number;serial:string}>("SELECT product_id,serial FROM serial_units WHERE business_id=? AND sale_id IS NULL AND NOT EXISTS(SELECT 1 FROM warranty_claims w WHERE w.business_id=serial_units.business_id AND w.product_id=serial_units.product_id AND w.replacement_serial=serial_units.serial) ORDER BY serial",[businessId]);
 const serialMap=new Map(serialConfigs.map(c=>[c.product_id,{warrantyDays:c.warranty_days,available:[] as string[]}]));for(const u of serialUnits)serialMap.get(u.product_id)?.available.push(u.serial);
 for(const p of products)if(serialMap.has(p.id)&&serialMap.get(p.id)!.available.length!==p.stock_units)throw Error("Serial inventory does not reconcile.");
 const barcodeRows=await db.getAllAsync<{product_id:number;code:string}>("SELECT product_id,code FROM product_barcodes WHERE business_id=? ORDER BY code COLLATE NOCASE",[businessId]);
 const barcodes=new Map<number,string[]>();for(const row of barcodeRows){const codes=barcodes.get(row.product_id)??[];codes.push(row.code);barcodes.set(row.product_id,codes);}
 const grouped=new Map<number,SellingOption[]>();
 for(const o of options){const list=grouped.get(o.product_id)??[];list.push({id:o.id,label:o.label,stockUnit:o.stock_unit,stockPerOption:o.stock_per_option,priceCentavos:o.price_centavos,quantityScale:o.quantity_scale});grouped.set(o.product_id,list);}
 return products.map(p=>{const recipe=recipes.get(p.id)??null,groups=modifiers.get(p.id)??[],madeToOrder=madeIds.has(p.id);
 const relevant=new Set([...(madeToOrder?recipe?.ingredients??[]:[]),...groups.flatMap(g=>g.choices.flatMap(c=>c.ingredients??[]))].map(i=>i.productId));
 const ingredientAvailability=Object.fromEntries([...relevant].map(id=>[id,rawAvailable.get(id)??0]));
 return {barcodes:barcodes.get(p.id)??[],serialTracking:serialMap.get(p.id),service:serviceIds.has(p.id),madeToOrder,recipe,ingredientAvailability,ingredientOnly:ingredientIds.has(p.id),modifiers:modifiers.get(p.id)??[],...(lotsByProduct.has(p.id)?{lots:lotsByProduct.get(p.id)!}:{}),variantFamily:familyByProduct.get(p.id),id:p.id,sku:p.sku,name:p.name,category:p.category,subcategory:p.subcategory,imageUri:p.image_uri,batchNumber:p.batch_number,expiryDate:p.expiry_date,stockUnit:p.stock_unit,stockQuantity:p.stock_units,lowStockQuantity:p.low_stock_units,quantityScale:stockScale(p.stock_unit),allowValueSale:p.allow_value_sale===1,options:grouped.get(p.id)??[]};});
}

/** Physical stock is retained for inventory; the cart sees only eligible stock. */
export function sellableStock(p:OperationalProduct,today=localDateKey(new Date())):number{
 if(p.service)return Number.MAX_SAFE_INTEGER;
 if(p.madeToOrder)return p.recipe?.ingredients.length?Math.min(...p.recipe.ingredients.map(i=>Math.floor((p.ingredientAvailability?.[i.productId]??0)/i.quantity))):0;
 return p.lots===undefined?p.stockQuantity:p.lots.reduce((sum,lot)=>sum+(lot.expiry_date===null||lot.expiry_date>=today?lot.quantity:0),0);
}
