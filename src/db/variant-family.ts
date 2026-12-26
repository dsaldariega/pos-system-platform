import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
export const VARIANT_FAMILY_COLUMNS=["business_id","id","name"] as const;
export const VARIANT_MEMBER_COLUMNS=["business_id","family_id","product_id","variant_key","attributes_json"] as const;
export type VariantTables={families:Row[];members:Row[]};
export async function createVariantSchema(db:MigrationDatabase){
 await db.execAsync(`CREATE TABLE IF NOT EXISTS variant_families(
 business_id TEXT NOT NULL REFERENCES business_profiles(id),id INTEGER NOT NULL CHECK(typeof(id)='integer' AND id>0),
 name TEXT NOT NULL CHECK(length(trim(name))>0),PRIMARY KEY(business_id,id));
 CREATE TABLE IF NOT EXISTS variant_members(
 business_id TEXT NOT NULL,family_id INTEGER NOT NULL,product_id INTEGER NOT NULL,
 variant_key TEXT NOT NULL,attributes_json TEXT NOT NULL,PRIMARY KEY(business_id,product_id),
 UNIQUE(business_id,family_id,variant_key),
 FOREIGN KEY(business_id,family_id) REFERENCES variant_families(business_id,id),
 FOREIGN KEY(business_id,product_id) REFERENCES universal_products(business_id,id));`);
}
export function variantKey(attributes:Readonly<Record<string,string>>){
 const entries=Object.entries(attributes);
 if(!entries.length||entries.length>3||entries.some(([k,v])=>!k.trim()||typeof v!=="string"||!v.trim()||k!==k.trim()||v!==v.trim())||new Set(entries.map(([k])=>k.toLowerCase())).size!==entries.length)throw Error("Invalid variant attributes.");
 return JSON.stringify(entries.map(([k,v])=>[k.toLowerCase(),v.toLowerCase()]).sort(([a],[b])=>a.localeCompare(b)));
}
const positive=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
export function validateVariantTables(input:unknown,id:string,products:readonly Row[]):VariantTables{
 if(!input||typeof input!=="object")throw Error("Missing variant records.");
 const t=input as VariantTables;
 if(!Array.isArray(t.families)||!Array.isArray(t.members))throw Error("Invalid variant records.");
 const exact=(row:Row,cols:readonly string[])=>!!row&&typeof row==="object"&&Object.keys(row).length===cols.length&&cols.every(k=>Object.prototype.hasOwnProperty.call(row,k))&&row.business_id===id;
 const families=new Set<number>(),members=new Set<number>(),keys=new Set<string>(),counts=new Map<number,number>(),pieceProducts=new Set(products.filter(p=>p.stock_unit==="piece").map(p=>p.id));
 for(const row of t.families){
  if(!exact(row,VARIANT_FAMILY_COLUMNS)||!positive(row.id)||families.has(row.id)||typeof row.name!=="string"||!row.name.trim())throw Error("Invalid variant family.");
  families.add(row.id);
 }
 for(const row of t.members){
  if(!exact(row,VARIANT_MEMBER_COLUMNS)||!positive(row.family_id)||!families.has(row.family_id)||!positive(row.product_id)||!pieceProducts.has(row.product_id)||members.has(row.product_id)||typeof row.attributes_json!=="string"||typeof row.variant_key!=="string")throw Error("Invalid variant member.");
  const attributes=JSON.parse(row.attributes_json);
  if(!attributes||typeof attributes!=="object"||Array.isArray(attributes)||variantKey(attributes)!==row.variant_key)throw Error("Invalid variant identity.");
  const key=JSON.stringify([row.family_id,row.variant_key]);
  if(keys.has(key))throw Error("Duplicate variant identity.");
  keys.add(key);members.add(row.product_id);counts.set(row.family_id,(counts.get(row.family_id)??0)+1);
 }
 for(const id of families)if(!(counts.get(id)??0))throw Error("Empty variant family.");
 return t;
}
export async function readVariantTables(db:CheckoutDatabase,id:string):Promise<VariantTables>{
 const families=await db.getAllAsync<Row>("SELECT "+VARIANT_FAMILY_COLUMNS.join(",")+" FROM variant_families WHERE business_id=? ORDER BY id",[id]);
 const members=await db.getAllAsync<Row>("SELECT "+VARIANT_MEMBER_COLUMNS.join(",")+" FROM variant_members WHERE business_id=? ORDER BY product_id",[id]);
 return {families,members};
}
export async function insertVariantTables(db:CheckoutDatabase,t:VariantTables){
 for(const row of t.families)await db.runAsync("INSERT INTO variant_families(business_id,id,name) VALUES(?,?,?)",VARIANT_FAMILY_COLUMNS.map(k=>row[k]));
 for(const row of t.members)await db.runAsync("INSERT INTO variant_members(business_id,family_id,product_id,variant_key,attributes_json) VALUES(?,?,?,?,?)",VARIANT_MEMBER_COLUMNS.map(k=>row[k]));
}
export async function deleteVariantTables(db:CheckoutDatabase,id:string){
 await db.runAsync("DELETE FROM variant_members WHERE business_id=?",[id]);
 await db.runAsync("DELETE FROM variant_families WHERE business_id=?",[id]);
}
