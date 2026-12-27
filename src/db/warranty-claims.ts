import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
import {normalizeSerial} from "./serial-inventory";
import {localDateKey,validDateKey} from "../features/pos/report-period";
import {applyStockMovement} from "../domain/stock-movement";
export const CLAIM_COLUMNS=["business_id","id","request_id","product_id","original_serial","replacement_serial","reason","claim_day"] as const;
export type WarrantyClaimRequest={requestId:string;productId:number;originalSerial:string;replacementSerial:string;reason:string};
export async function createWarrantySchema(db:MigrationDatabase){await db.execAsync(`CREATE TABLE IF NOT EXISTS warranty_claims(business_id TEXT NOT NULL,id INTEGER NOT NULL,request_id TEXT NOT NULL,product_id INTEGER NOT NULL,original_serial TEXT NOT NULL,replacement_serial TEXT NOT NULL,reason TEXT NOT NULL,claim_day TEXT NOT NULL,PRIMARY KEY(business_id,id),UNIQUE(business_id,request_id),UNIQUE(business_id,product_id,original_serial),UNIQUE(business_id,product_id,replacement_serial),FOREIGN KEY(business_id,product_id,original_serial) REFERENCES serial_units(business_id,product_id,serial),FOREIGN KEY(business_id,product_id,replacement_serial) REFERENCES serial_units(business_id,product_id,serial));`);}
export async function readWarrantyClaims(db:CheckoutDatabase,b:string){return db.getAllAsync<Row>("SELECT "+CLAIM_COLUMNS.join(",")+" FROM warranty_claims WHERE business_id=? ORDER BY id",[b]);}
export async function replaceWarrantyUnit(db:CheckoutDatabase,b:string,r:WarrantyClaimRequest){
 const original=normalizeSerial(r.originalSerial),replacement=normalizeSerial(r.replacementSerial),reason=r.reason.trim();
 if(!r.requestId.trim()||!Number.isSafeInteger(r.productId)||r.productId<=0||original===replacement||!reason||reason.length>500)throw Error("Invalid warranty replacement.");
 await db.execAsync("BEGIN IMMEDIATE");try{
 const previous=await db.getFirstAsync<Row>("SELECT * FROM warranty_claims WHERE business_id=? AND request_id=?",[b,r.requestId]);
 if(previous){if(previous.product_id!==r.productId||previous.original_serial!==original||previous.replacement_serial!==replacement||previous.reason!==reason)throw Error("Claim request changed.");await db.execAsync("COMMIT");return {id:Number(previous.id),replayed:true};}
 if(await db.getFirstAsync("SELECT business_id FROM pending_checkouts WHERE business_id=?",[b]))throw Error("Resolve pending checkout first.");
 const unit=await db.getFirstAsync<{sale_id:number|null;line_no:number|null;warranty_until:string|null}>("SELECT sale_id,line_no,warranty_until FROM serial_units WHERE business_id=? AND product_id=? AND serial=?",[b,r.productId,original]);
 const day=localDateKey(new Date());
 if(!unit||unit.sale_id===null||!unit.warranty_until||unit.warranty_until<day)throw Error("Original unit has no active warranty.");
 if(await db.getFirstAsync("SELECT id FROM warranty_claims WHERE business_id=? AND product_id=? AND original_serial=?",[b,r.productId,original]))throw Error("Original unit already replaced.");
 if(await db.getFirstAsync("SELECT refund_id FROM sale_refund_lines WHERE business_id=? AND sale_id=? AND line_no=?",[b,unit.sale_id,unit.line_no]))throw Error("Refunded receipt lines require manual warranty review.");
 if(!await db.getFirstAsync("SELECT serial FROM serial_units WHERE business_id=? AND product_id=? AND serial=? AND sale_id IS NULL",[b,r.productId,replacement])||await db.getFirstAsync("SELECT id FROM warranty_claims WHERE business_id=? AND product_id=? AND replacement_serial=?",[b,r.productId,replacement]))throw Error("Replacement serial unavailable.");
 const p=await db.getFirstAsync<{stock_units:number;archived:number}>("SELECT stock_units,archived FROM universal_products WHERE business_id=? AND id=?",[b,r.productId]);
 if(!p||p.archived)throw Error("Product unavailable.");
 const id=(await db.getFirstAsync<{id:number}>("SELECT COALESCE(MAX(id),0)+1 id FROM warranty_claims WHERE business_id=?",[b]))?.id??1;
 const ref="WARRANTY-"+id,next=applyStockMovement(p.stock_units,{businessId:b,productId:r.productId,unit:"piece",kind:"damage",delta:-1,reference:ref});
 await db.runAsync("INSERT INTO warranty_claims(business_id,id,request_id,product_id,original_serial,replacement_serial,reason,claim_day) VALUES(?,?,?,?,?,?,?,?)",[b,id,r.requestId,r.productId,original,replacement,reason,day]);
 await db.runAsync("UPDATE universal_products SET stock_units=? WHERE business_id=? AND id=?",[next,b,r.productId]);
 await db.runAsync("INSERT INTO stock_movements(business_id,product_id,stock_unit,kind,delta,balance_after,reference) VALUES(?,?,?,?,?,?,?)",[b,r.productId,"piece","damage",-1,next,ref]);
 await db.execAsync("COMMIT");return {id,replayed:false};
 }catch(e){try{await db.execAsync("ROLLBACK");}catch{}throw e;}
}
export function validateWarrantyClaims(input:unknown,b:string,units:readonly Row[],movements:readonly Row[]):Row[]{
 if(!Array.isArray(input))throw Error("Invalid warranty records.");
 const key=(p:unknown,s:unknown)=>JSON.stringify([p,s]),map=new Map(units.map(u=>[key(u.product_id,u.serial),u])),ids=new Set<number>(),requests=new Set<string>(),originals=new Set<string>(),replacements=new Set<string>();
 for(const r of input){const a=key(r?.product_id,r?.original_serial),z=key(r?.product_id,r?.replacement_serial),original=map.get(a),replacement=map.get(z);
 if(!r||typeof r!=="object"||Object.keys(r).length!==CLAIM_COLUMNS.length||!CLAIM_COLUMNS.every(k=>Object.prototype.hasOwnProperty.call(r,k))||r.business_id!==b||!Number.isSafeInteger(r.id)||r.id<=0||ids.has(r.id)||typeof r.request_id!=="string"||!r.request_id.trim()||requests.has(r.request_id)||a===z||originals.has(a)||replacements.has(z)||!original||original.sale_id===null||typeof original.warranty_until!=="string"||!replacement||replacement.sale_id!==null||typeof r.claim_day!=="string"||!validDateKey(r.claim_day)||r.claim_day>original.warranty_until||typeof r.reason!=="string"||!r.reason.trim())throw Error("Invalid warranty claim.");
 const m=movements.filter(m=>m.reference==="WARRANTY-"+r.id);if(m.length!==1||m[0].product_id!==r.product_id||m[0].kind!=="damage"||m[0].delta!==-1)throw Error("Warranty stock reconciliation failed.");
 ids.add(r.id);requests.add(r.request_id);originals.add(a);replacements.add(z);}
 return input as Row[];
}
export async function insertWarrantyClaims(db:CheckoutDatabase,rows:readonly Row[]){for(const r of rows)await db.runAsync("INSERT INTO warranty_claims("+CLAIM_COLUMNS.join(",")+") VALUES(?,?,?,?,?,?,?,?)",CLAIM_COLUMNS.map(k=>r[k]));}
export async function deleteWarrantyClaims(db:CheckoutDatabase,b:string){await db.runAsync("DELETE FROM warranty_claims WHERE business_id=?",[b]);}
