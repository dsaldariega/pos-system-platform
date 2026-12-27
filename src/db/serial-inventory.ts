import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
import {validDateKey} from "../features/pos/report-period";
export const SERIAL_CONFIG=["business_id","product_id","warranty_days"] as const;
export const SERIAL_UNITS=["business_id","product_id","serial","sale_id","line_no","warranty_until"] as const;
export type SerialTables={configs:Row[];units:Row[]};
export function normalizeSerial(value:string){const s=value.trim().toUpperCase();if(!s||s.length>120||/[\r\n\t]/.test(s))throw Error("Invalid serial number.");return s;}
export function warrantyEnd(day:string,days:number){if(!validDateKey(day)||!Number.isSafeInteger(days)||days<0||days>3650)throw Error("Invalid warranty period.");if(!days)return null;const d=new Date(day+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export async function createSerialSchema(db:MigrationDatabase){await db.execAsync(`CREATE TABLE IF NOT EXISTS serial_configs(business_id TEXT NOT NULL,product_id INTEGER NOT NULL,warranty_days INTEGER NOT NULL CHECK(warranty_days BETWEEN 0 AND 3650),PRIMARY KEY(business_id,product_id),FOREIGN KEY(business_id,product_id) REFERENCES universal_products(business_id,id));
CREATE TABLE IF NOT EXISTS serial_units(business_id TEXT NOT NULL,product_id INTEGER NOT NULL,serial TEXT NOT NULL,sale_id INTEGER,line_no INTEGER,warranty_until TEXT,PRIMARY KEY(business_id,product_id,serial),FOREIGN KEY(business_id,product_id) REFERENCES serial_configs(business_id,product_id),FOREIGN KEY(business_id,sale_id,line_no) REFERENCES universal_sale_items(business_id,sale_id,line_no),CHECK((sale_id IS NULL AND line_no IS NULL AND warranty_until IS NULL) OR (sale_id IS NOT NULL AND line_no IS NOT NULL))); CREATE INDEX IF NOT EXISTS idx_serial_sale ON serial_units(business_id,sale_id,line_no);`);}
export async function serialConfig(db:CheckoutDatabase,b:string,p:number){return db.getFirstAsync<{warranty_days:number}>("SELECT warranty_days FROM serial_configs WHERE business_id=? AND product_id=?",[b,p]);}
export async function checkSerialSelection(db:CheckoutDatabase,b:string,p:number,quantity:number,serials:readonly string[],expectedDays:number|undefined){
 const config=await serialConfig(db,b,p);
 if(!config){if(serials.length||expectedDays!==undefined)throw Error("Serial tracking changed.");return;}
 if(expectedDays!==config.warranty_days||serials.length!==quantity||new Set(serials).size!==serials.length||serials.some(s=>normalizeSerial(s)!==s))throw Error("Select one unique serial per sold unit.");
 for(const s of serials)if(!await db.getFirstAsync("SELECT serial FROM serial_units WHERE business_id=? AND product_id=? AND serial=? AND sale_id IS NULL AND NOT EXISTS(SELECT 1 FROM warranty_claims w WHERE w.business_id=serial_units.business_id AND w.product_id=serial_units.product_id AND w.replacement_serial=serial_units.serial)",[b,p,s]))throw Error("Serial unavailable: "+s);
}
export async function assignSerials(db:CheckoutDatabase,b:string,p:number,serials:readonly string[],days:number|undefined,sale:number,line:number,day:string){
 if(!serials.length)return;
 await checkSerialSelection(db,b,p,serials.length,serials,days);
 for(const s of serials)await db.runAsync("UPDATE serial_units SET sale_id=?,line_no=?,warranty_until=? WHERE business_id=? AND product_id=? AND serial=? AND sale_id IS NULL",[sale,line,warrantyEnd(day,days!),b,p,s]);
}
export async function readSerialTables(db:CheckoutDatabase,b:string):Promise<SerialTables>{return {configs:await db.getAllAsync<Row>("SELECT "+SERIAL_CONFIG.join(",")+" FROM serial_configs WHERE business_id=?",[b]),units:await db.getAllAsync<Row>("SELECT "+SERIAL_UNITS.join(",")+" FROM serial_units WHERE business_id=?",[b])};}
export function validateSerialTables(input:unknown,b:string,products:readonly Row[],options:readonly Row[],lines:readonly Row[],sales:readonly Row[],incompatible:readonly Row[],claims:readonly Row[]=[]):SerialTables{
 if(!input||typeof input!=="object")throw Error("Missing serial data.");const t=input as SerialTables;
 if(!Array.isArray(t.configs)||!Array.isArray(t.units))throw Error("Invalid serial data.");
 const ps=new Map(products.map(p=>[p.id,p])),blocked=new Set(incompatible.map(p=>p.product_id)),configs=new Map<number,Row>(),available=new Map<number,number>(),seen=new Set<string>(),byLine=new Map<string,Row[]>();
 const key=(a:unknown,b:unknown)=>JSON.stringify([a,b]),lineMap=new Map(lines.map(l=>[key(l.sale_id,l.line_no),l]));
 const exact=(row:Row,cols:readonly string[])=>!!row&&typeof row==="object"&&row.business_id===b&&Object.keys(row).length===cols.length&&cols.every(k=>Object.prototype.hasOwnProperty.call(row,k));
 for(const c of t.configs){const p=ps.get(c.product_id),opts=options.filter(o=>o.product_id===c.product_id);if(!exact(c,SERIAL_CONFIG)||!p||p.stock_unit!=="piece"||p.batch_number!==null||p.expiry_date!==null||blocked.has(c.product_id)||configs.has(Number(c.product_id))||!Number.isSafeInteger(c.warranty_days)||Number(c.warranty_days)<0||Number(c.warranty_days)>3650||opts.length!==1||opts[0].id!=="piece"||opts[0].stock_per_option!==1||opts[0].quantity_scale!==1)throw Error("Invalid serial configuration.");configs.set(Number(c.product_id),c);}
 for(const u of t.units){const k=key(u.product_id,u.serial);if(!exact(u,SERIAL_UNITS)||!configs.has(Number(u.product_id))||typeof u.serial!=="string"||normalizeSerial(u.serial)!==u.serial||seen.has(k))throw Error("Invalid serial unit.");seen.add(k);
 if(u.sale_id===null){if(u.line_no!==null||u.warranty_until!==null)throw Error("Invalid unsold serial.");available.set(Number(u.product_id),(available.get(Number(u.product_id))??0)+1);}
 else{const lk=key(u.sale_id,u.line_no),l=lineMap.get(lk);if(!l||l.product_id!==u.product_id||u.warranty_until!==null&&(typeof u.warranty_until!=="string"||!validDateKey(u.warranty_until)))throw Error("Invalid serial sale relationship.");const list=byLine.get(lk)??[];list.push(u);byLine.set(lk,list);}}
 for(const claim of claims){const id=Number(claim.product_id);available.set(id,(available.get(id)??0)-1);}
 for(const [p] of configs)if((available.get(p)??0)!==ps.get(p)?.stock_units)throw Error("Serial stock does not reconcile.");
 const verified=new Set<string>();
 for(const sale of sales){if(typeof sale.request_payload!=="string")continue;const payload=JSON.parse(sale.request_payload);if(!Array.isArray(payload?.[1]))continue;for(const [i,l] of payload[1].entries()){if(!Array.isArray(l))continue;const snap=l.find((v:unknown)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.prototype.hasOwnProperty.call(v,"serials"));if(!snap)continue;const lk=key(sale.id,i+1),rows=byLine.get(lk)??[],sold=lineMap.get(lk);if(!sold||!Array.isArray(snap.serials)||rows.length!==sold.stock_units||rows.length!==snap.serials.length||new Set(snap.serials).size!==rows.length||rows.some(u=>!snap.serials.includes(u.serial)||u.product_id!==l[0])||!Number.isSafeInteger(snap.warrantyDays)||snap.warrantyDays<0||snap.warrantyDays>3650)throw Error("Serial receipt reconciliation failed.");verified.add(lk);}}
 if(verified.size!==byLine.size)throw Error("Missing serial receipt snapshot.");return t;
}
export async function insertSerialTables(db:CheckoutDatabase,t:SerialTables){for(const [table,cols,rows] of [["serial_configs",SERIAL_CONFIG,t.configs],["serial_units",SERIAL_UNITS,t.units]] as const)for(const row of rows)await db.runAsync("INSERT INTO "+table+"("+cols.join(",")+") VALUES("+cols.map(()=>"?").join(",")+")",cols.map(k=>row[k]));}
export async function deleteSerialTables(db:CheckoutDatabase,b:string){await db.runAsync("DELETE FROM serial_units WHERE business_id=?",[b]);await db.runAsync("DELETE FROM serial_configs WHERE business_id=?",[b]);}
