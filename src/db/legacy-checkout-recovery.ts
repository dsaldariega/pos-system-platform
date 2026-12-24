import {assertLegacyLineQuote} from "../features/pos/legacy-line-validation";
import type {CartLine} from "../types";
import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
export type LegacyPending={requestId:string;lines:CartLine[];tender:number};
export async function createLegacyReceiptSchema(db:MigrationDatabase){
 await db.execAsync("CREATE TABLE IF NOT EXISTS legacy_checkout_receipts(business_id TEXT NOT NULL REFERENCES business_profiles(id),request_id TEXT NOT NULL,invoice TEXT NOT NULL,request_json TEXT NOT NULL,PRIMARY KEY(business_id,request_id))");
}
export async function assertLegacyEngine(db:CheckoutDatabase,id:string){
 const rows=await db.getAllAsync<{id:string;operational_engine:string}>("SELECT id,operational_engine FROM business_profiles LIMIT 2");
 if(rows.length!==1||rows[0].id!==id||rows[0].operational_engine!=="legacy")throw Error("Legacy business unavailable.");
}
export function validateLegacyPending(p:LegacyPending){
 if(!p||typeof p.requestId!=="string"||!p.requestId||!Array.isArray(p.lines)||!p.lines.length||!Number.isFinite(p.tender)||p.tender<=0||p.lines.some(l=>!l?.product||!Number.isSafeInteger(l.product.id)||!Number.isFinite(l.lineTotal)||l.lineTotal<=0||!Number.isFinite(l.quantityKg)||l.quantityKg<=0||!Number.isFinite(l.unitPrice)||l.unitPrice<=0||!["KILO","SACK","PESO"].includes(l.saleMode)))throw Error("Invalid pending order.");
 const cents=p.lines.reduce((n,l)=>n+Math.round(l.lineTotal*100),0);
 if(!Number.isSafeInteger(cents)||!Number.isSafeInteger(Math.round(p.tender*100)))throw Error("Order amount outside supported range.");
 if(Number(p.tender.toFixed(2))<cents/100)throw Error("Insufficient payment.");
 // Older pending payloads must remain readable, including already saved receipts.
 for(const line of p.lines)if(line.quoteInputs!==undefined)assertLegacyLineQuote(line);
 return p;
}
export async function readLegacyPending(db:CheckoutDatabase,id:string){
 await assertLegacyEngine(db,id);
 const row=await db.getFirstAsync<{request_id:string;request_json:string}>("SELECT request_id,request_json FROM pending_checkouts WHERE business_id=?",[id]);
 if(!row)return null;
 const p=validateLegacyPending(JSON.parse(row.request_json));
 if(p.requestId!==row.request_id)throw Error("Pending order identity mismatch.");
 return p;
}
export async function prepareLegacyPending(db:CheckoutDatabase,id:string,p:LegacyPending){
 validateLegacyPending(p);
 const current=await readLegacyPending(db,id);
 if(current){if(JSON.stringify(current)!==JSON.stringify(p))throw Error("Resolve the existing checkout first.");return;}
 if(await db.getFirstAsync("SELECT request_id FROM legacy_checkout_receipts WHERE business_id=? AND request_id=?",[id,p.requestId]))throw Error("Request already saved.");
 await db.runAsync("INSERT INTO pending_checkouts(business_id,request_id,request_json) VALUES(?,?,?)",[id,p.requestId,JSON.stringify(p)]);
}
export async function resolveLegacyPending(db:CheckoutDatabase,id:string,requestId:string,cancel:boolean){
 const p=await readLegacyPending(db,id);
 if(p&&p.requestId!==requestId)throw Error("Pending order changed.");
 const saved=await db.getFirstAsync("SELECT invoice FROM legacy_checkout_receipts WHERE business_id=? AND request_id=?",[id,requestId]);
 if(cancel?!!saved:!saved)throw Error(cancel?"Sale already saved. Retry checkout to retrieve receipt.":"Sale not confirmed.");
 await db.runAsync("DELETE FROM pending_checkouts WHERE business_id=? AND request_id=?",[id,requestId]);
}
