import {readProductBarcodes} from "./product-barcodes";
import {formatStock,type StockUnit} from "../domain/selling";
import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
export const CATALOG_ACTIVITY_COLUMNS=["id","business_id","product_id","product_name","kind","reference","old_value","new_value","details","created_at"] as const;
const KINDS=["PRODUCT_CREATE","PRODUCT_EDIT","PRICE_UPDATE","PRODUCT_ARCHIVE"] as const;
type Kind=typeof KINDS[number];
export async function createCatalogActivitySchema(db:MigrationDatabase){
 await db.execAsync(`CREATE TABLE IF NOT EXISTS catalog_activity(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 business_id TEXT NOT NULL, product_id INTEGER NOT NULL,
 product_name TEXT NOT NULL CHECK(length(trim(product_name))>0),
 kind TEXT NOT NULL CHECK(kind IN ('PRODUCT_CREATE','PRODUCT_EDIT','PRICE_UPDATE','PRODUCT_ARCHIVE')),
 reference TEXT NOT NULL, old_value TEXT NOT NULL, new_value TEXT NOT NULL, details TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(business_id,product_id) REFERENCES universal_products(business_id,id));
 CREATE INDEX IF NOT EXISTS idx_catalog_activity_business_date ON catalog_activity(business_id,created_at DESC,id DESC);`);
}
export function validateCatalogActivity(input:unknown,businessId:string,products:readonly Row[]):Row[]{
 if(!Array.isArray(input))throw Error("Missing catalog activity records.");
 const ids=new Set<number>(),productIds=new Set(products.map(p=>p.id));
 for(const row of input){
  if(!row||typeof row!=="object"||Object.keys(row).length!==CATALOG_ACTIVITY_COLUMNS.length||CATALOG_ACTIVITY_COLUMNS.some(k=>!Object.prototype.hasOwnProperty.call(row,k)))throw Error("Invalid catalog activity row.");
  if(row.business_id!==businessId||!Number.isSafeInteger(row.id)||row.id<=0||ids.has(row.id)||!Number.isSafeInteger(row.product_id)||!productIds.has(row.product_id))throw Error("Invalid catalog activity ownership or relationship.");
  if(!KINDS.includes(row.kind)||!["product_name","reference","details","created_at"].every(k=>typeof row[k]==="string"&&row[k].trim())||typeof row.old_value!=="string"||typeof row.new_value!=="string")throw Error("Invalid catalog activity values.");
  ids.add(row.id);
 }
 return input as Row[];
}
type CatalogSnapshot={barcodes?:string[];name:string;sku:string;category:string;subcategory:string;low_stock_units:number;stock_unit:StockUnit;batch_number:string|null;expiry_date:string|null;allow_value_sale:number;image_uri:string|null;archived:number;options:{id:string;label:string;stock_per_option:number;price_centavos:number;quantity_scale:number}[]};
/** Snapshot before and after the mutation inside the same write transaction. No stock quantities in catalog events. */
export async function catalogSnapshot(db:CheckoutDatabase,businessId:string,id:number):Promise<CatalogSnapshot>{
 const p=await db.getFirstAsync<Omit<CatalogSnapshot,"options">>("SELECT name,sku,category,subcategory,low_stock_units,stock_unit,batch_number,expiry_date,allow_value_sale,image_uri,archived FROM universal_products WHERE business_id=? AND id=?",[businessId,id]);
 if(!p)throw Error("Product unavailable for activity.");
 const options=await db.getAllAsync<CatalogSnapshot["options"][number]>("SELECT id,label,stock_per_option,price_centavos,quantity_scale FROM selling_options WHERE business_id=? AND product_id=? ORDER BY id",[businessId,id]);
 return {...p,options,barcodes:await readProductBarcodes(db,businessId,id)};
}
function fields(p:CatalogSnapshot):Record<string,string>{
 return {"Name":p.name,"SKU":p.sku,"Barcodes":p.barcodes?.join(", ")||"None","Category":p.category,"Subcategory":p.subcategory||"None","Low stock":formatStock(p.low_stock_units,p.stock_unit),"Batch":p.batch_number??"None","Expiry":p.expiry_date??"None","Peso selling":p.allow_value_sale?"Enabled":"Disabled","Image":p.image_uri?"Attached":"None","Status":p.archived?"Archived":"Active"};
}
function optionsText(p:CatalogSnapshot){
 return p.options.map(o=>o.label+" ["+o.id+"] · ₱"+(o.price_centavos/100).toFixed(2)+" / "+formatStock(o.stock_per_option,p.stock_unit)+" · scale "+o.quantity_scale).join("; ");
}
const describe=(v:Record<string,string>,keys=Object.keys(v))=>keys.map(k=>k+": "+v[k]).join(" · ");
export async function recordCatalogChange(db:CheckoutDatabase,businessId:string,id:number,before:CatalogSnapshot|null,reference:string){
 const after=await catalogSnapshot(db,businessId,id),next=fields(after),price=optionsText(after);
 async function insert(kind:Kind,oldValue:string,newValue:string,details:string){
  await db.runAsync("INSERT INTO catalog_activity(business_id,product_id,product_name,kind,reference,old_value,new_value,details) VALUES(?,?,?,?,?,?,?,?)",[businessId,id,after.name,kind,reference,oldValue,newValue,details]);
 }
 if(!before){await insert("PRODUCT_CREATE","",describe(next)+" · Selling options: "+price,"Product created");return;}
 const previous=fields(before),keys=Object.keys(next).filter(k=>next[k]!==previous[k]);
 if(before.image_uri!==after.image_uri&&!keys.includes("Image")){keys.push("Image");previous.Image="Previously attached";next.Image="Replaced";}
 if(keys.length)await insert(after.archived&&!before.archived?"PRODUCT_ARCHIVE":"PRODUCT_EDIT",describe(previous,keys),describe(next,keys),"Changed: "+keys.join(", "));
 const oldPrice=optionsText(before);
 if(JSON.stringify(before.options)!==JSON.stringify(after.options))await insert("PRICE_UPDATE",oldPrice,price,"Selling price or option changed");
}
