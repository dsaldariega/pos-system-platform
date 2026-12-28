import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
import {insertBoundRows} from "./bulk-insert";

export type PurchaseInput={supplierId:number|null;totalCentavos:number|null};
export type SupplierDraft={name:string;contact:string;notes:string};
export type Supplier={business_id:string;id:number;name:string;contact:string;notes:string;archived:number};
export type PurchaseRow={business_id:string;movement_id:number;supplier_id:number|null;supplier_name:string|null;total_centavos:number|null};
export type PurchaseHistory=PurchaseRow&{product_id:number;product_name:string;stock_unit:import("../domain/selling").StockUnit;quantity:number;reference:string;created_at:string};
export type PurchasingTables={suppliers:Supplier[];receipts:PurchaseRow[]};
const SUPPLIER_COLUMNS=["business_id","id","name","contact","notes","archived"] as const;
const PURCHASE_COLUMNS=["business_id","movement_id","supplier_id","supplier_name","total_centavos"] as const;
export async function createPurchasingSchema(db:MigrationDatabase){
 await db.execAsync("CREATE TABLE IF NOT EXISTS suppliers(business_id TEXT NOT NULL REFERENCES business_profiles(id),id INTEGER NOT NULL CHECK(id>0),name TEXT NOT NULL COLLATE NOCASE CHECK(length(trim(name))>0),contact TEXT NOT NULL DEFAULT '',notes TEXT NOT NULL DEFAULT '',archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN(0,1)),PRIMARY KEY(business_id,id),UNIQUE(business_id,name)); CREATE TABLE IF NOT EXISTS purchase_receipts(business_id TEXT NOT NULL REFERENCES business_profiles(id),movement_id INTEGER NOT NULL REFERENCES stock_movements(id),supplier_id INTEGER,supplier_name TEXT,total_centavos INTEGER CHECK(total_centavos IS NULL OR (typeof(total_centavos)='integer' AND total_centavos BETWEEN 0 AND 9007199254740991)),PRIMARY KEY(business_id,movement_id),FOREIGN KEY(business_id,supplier_id) REFERENCES suppliers(business_id,id),CHECK((supplier_id IS NULL AND supplier_name IS NULL) OR (supplier_id IS NOT NULL AND supplier_name IS NOT NULL)),CHECK(supplier_id IS NOT NULL OR total_centavos IS NOT NULL)); CREATE INDEX IF NOT EXISTS idx_purchase_supplier ON purchase_receipts(business_id,supplier_id,movement_id);");
}
const foldName=(name:string)=>name.trim().replace(/[A-Z]/g,v=>v.toLowerCase());
const positive=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
const natural=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
function bounded(v:unknown,max:number,required=false):v is string{return typeof v==="string"&&v.length<=max&&(!required||!!v.trim());}
export async function listSuppliers(db:CheckoutDatabase,b:string){return db.getAllAsync<Supplier>("SELECT "+SUPPLIER_COLUMNS.join(",")+" FROM suppliers WHERE business_id=? ORDER BY archived,name COLLATE NOCASE,id",[b]);}
export async function saveSupplier(db:CheckoutDatabase,b:string,id:number|null,draft:SupplierDraft){
 const name=draft.name.trim(),contact=draft.contact.trim(),notes=draft.notes.trim();
 if(!bounded(name,160,true)||!bounded(contact,240)||!bounded(notes,1000))throw Error("Enter a supplier name (max 160 characters) and valid contact/notes.");
 if(id!==null&&!positive(id))throw Error("Invalid supplier.");
 if(await db.getFirstAsync("SELECT id FROM suppliers WHERE business_id=? AND name=? COLLATE NOCASE AND id<>?",[b,name,id??0]))throw Error("Supplier name already exists.");
 if(id===null){
  const next=(await db.getFirstAsync<{id:number}>("SELECT COALESCE(MAX(id),0)+1 id FROM suppliers WHERE business_id=?",[b]))?.id;
  if(!positive(next))throw Error("Supplier ID exhausted.");
  await db.runAsync("INSERT INTO suppliers(business_id,id,name,contact,notes) VALUES(?,?,?,?,?)",[b,next,name,contact,notes]);return next;
 }
 if(!await db.getFirstAsync("SELECT id FROM suppliers WHERE business_id=? AND id=?",[b,id]))throw Error("Supplier unavailable.");
 await db.runAsync("UPDATE suppliers SET name=?,contact=?,notes=? WHERE business_id=? AND id=?",[name,contact,notes,b,id]);return id;
}
export async function archiveSupplier(db:CheckoutDatabase,b:string,id:number,archived:boolean){
 if(!positive(id)||typeof archived!=="boolean"||!await db.getFirstAsync("SELECT id FROM suppliers WHERE business_id=? AND id=?",[b,id]))throw Error("Supplier unavailable.");
 await db.runAsync("UPDATE suppliers SET archived=? WHERE business_id=? AND id=?",[Number(archived),b,id]);
}
/** Called immediately after inserting a restock movement, inside the same inventory transaction. */
export async function recordPurchase(db:CheckoutDatabase,b:string,productId:number,input:PurchaseInput|undefined){
 if(!input)return;
 if(input.supplierId===null&&input.totalCentavos===null)return;
 if(input.supplierId!==null&&!positive(input.supplierId)||input.totalCentavos!==null&&!natural(input.totalCentavos))throw Error("Invalid supplier or purchase cost.");
 const supplier=input.supplierId===null?null:await db.getFirstAsync<{name:string}>("SELECT name FROM suppliers WHERE business_id=? AND id=? AND archived=0",[b,input.supplierId]);
 if(input.supplierId!==null&&!supplier)throw Error("Choose an active supplier.");
 const movement=await db.getFirstAsync<{id:number;business_id:string;product_id:number;kind:string;delta:number}>("SELECT id,business_id,product_id,kind,delta FROM stock_movements WHERE id=last_insert_rowid()");
 if(!movement||movement.business_id!==b||movement.product_id!==productId||movement.kind!=="restock"||!positive(movement.delta))throw Error("Purchase must match the recorded stock receipt.");
 await db.runAsync("INSERT INTO purchase_receipts(business_id,movement_id,supplier_id,supplier_name,total_centavos) VALUES(?,?,?,?,?)",[b,movement.id,input.supplierId,supplier?.name??null,input.totalCentavos]);
}
export async function purchaseHistory(db:CheckoutDatabase,b:string,supplierId:number|null=null,page=0){
 if(supplierId!==null&&!positive(supplierId)||!natural(page)||page>Math.floor(Number.MAX_SAFE_INTEGER/30))throw Error("Invalid purchase filter.");
 const filter=supplierId===null?"":" AND r.supplier_id=?",params=supplierId===null?[b]:[b,supplierId];
 const count=(await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM purchase_receipts r WHERE r.business_id=?"+filter,params))?.n??0;
 const current=Math.min(page,Math.max(0,Math.ceil(count/30)-1));
 const rows=await db.getAllAsync<PurchaseHistory>("SELECT r.*,m.product_id,p.name product_name,m.stock_unit,m.delta quantity,m.reference,m.created_at FROM purchase_receipts r JOIN stock_movements m ON m.id=r.movement_id AND m.business_id=r.business_id JOIN universal_products p ON p.business_id=m.business_id AND p.id=m.product_id WHERE r.business_id=?"+filter+" ORDER BY m.id DESC LIMIT 30 OFFSET ?",[...params,current*30]);
 return {rows,count,page:current};
}
export async function readPurchasingTables(db:CheckoutDatabase,b:string):Promise<PurchasingTables>{
 return {suppliers:await db.getAllAsync<Supplier>("SELECT "+SUPPLIER_COLUMNS.join(",")+" FROM suppliers WHERE business_id=? ORDER BY id",[b]),receipts:await db.getAllAsync<PurchaseRow>("SELECT "+PURCHASE_COLUMNS.join(",")+" FROM purchase_receipts WHERE business_id=? ORDER BY movement_id",[b])};
}
export function validatePurchasingTables(value:unknown,b:string,movements:readonly Row[]):PurchasingTables{
 if(!value||typeof value!=="object")throw Error("Invalid purchasing backup.");
 const t=value as PurchasingTables;
 if(Object.keys(t).length!==2||!Array.isArray(t.suppliers)||!Array.isArray(t.receipts))throw Error("Invalid purchasing backup tables.");
 const ids=new Set<number>(),names=new Set<string>(),used=new Set<number>(),movementMap=new Map(movements.map(m=>[m.id,m]));
 const exact=(row:unknown,cols:readonly string[])=>!!row&&typeof row==="object"&&Object.keys(row).length===cols.length&&cols.every(k=>Object.prototype.hasOwnProperty.call(row,k));
 for(const s of t.suppliers){
  if(!exact(s,SUPPLIER_COLUMNS)||s.business_id!==b||!positive(s.id)||ids.has(s.id)||!bounded(s.name,160,true)||names.has(foldName(s.name))||!bounded(s.contact,240)||!bounded(s.notes,1000)||![0,1].includes(s.archived))throw Error("Invalid supplier backup row.");
  ids.add(s.id);names.add(foldName(s.name));
 }
 for(const p of t.receipts){
  if(!exact(p,PURCHASE_COLUMNS)||p.business_id!==b||!positive(p.movement_id)||used.has(p.movement_id)||p.supplier_id!==null&&(!positive(p.supplier_id)||!ids.has(p.supplier_id))||p.supplier_id===null&&p.supplier_name!==null||p.supplier_id!==null&&!bounded(p.supplier_name,160,true)||p.total_centavos!==null&&!natural(p.total_centavos)||p.supplier_id===null&&p.total_centavos===null)throw Error("Invalid purchase backup row.");
  const m=movementMap.get(p.movement_id);if(!m||m.business_id!==b||m.kind!=="restock"||!positive(m.delta))throw Error("Purchase movement mismatch.");
  used.add(p.movement_id);
 }
 return t;
}
export async function insertPurchasingTables(db:CheckoutDatabase,t:PurchasingTables){
 await insertBoundRows(db,"INSERT INTO suppliers("+SUPPLIER_COLUMNS.join(",")+") VALUES ",SUPPLIER_COLUMNS.length,t.suppliers.map(s=>SUPPLIER_COLUMNS.map(k=>s[k])));
 await insertBoundRows(db,"INSERT INTO purchase_receipts("+PURCHASE_COLUMNS.join(",")+") VALUES ",PURCHASE_COLUMNS.length,t.receipts.map(p=>PURCHASE_COLUMNS.map(k=>p[k])));
}
export async function deletePurchasingTables(db:CheckoutDatabase,b:string){
 await db.runAsync("DELETE FROM purchase_receipts WHERE business_id=?",[b]);await db.runAsync("DELETE FROM suppliers WHERE business_id=?",[b]);
}
