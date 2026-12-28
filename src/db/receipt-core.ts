import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import {readSaleDetails,type ReportLine,type ReportSale} from "./canonical-reports";
import {readEngine} from "./engine-selection";

export type ReceiptIdentity={source:ReportSale["source"];id:number};
export type ReceiptSettlement={kind:"deposit"|"exchange";cash_centavos:number;adjustment_centavos:number;deposit_label:string|null};
export type ReceiptDocument={brand:{name:string;address:string|null;contact:string|null;logoUri:string|null;sample:boolean};sale:ReportSale;lines:ReportLine[];settlement:ReceiptSettlement|null};
export async function createReceiptPreferenceSchema(db:MigrationDatabase){
 await db.execAsync("CREATE TABLE IF NOT EXISTS receipt_preferences(business_id TEXT PRIMARY KEY NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,auto_save INTEGER NOT NULL CHECK(auto_save IN (0,1)))");
}
async function active(db:CheckoutDatabase,id:string){if(await readEngine(db,id)!=="universal")throw Error("PDF receipts require an active Universal POS business.");}
export async function readReceiptAutoSave(db:CheckoutDatabase,id:string){
 await active(db,id);
 const row=await db.getFirstAsync<{auto_save:number}>("SELECT auto_save FROM receipt_preferences WHERE business_id=?",[id]);
 return !row||row.auto_save===1;
}
export async function writeReceiptAutoSave(db:CheckoutDatabase,id:string,value:boolean){
 await active(db,id);
 if(typeof value!=="boolean")throw Error("Invalid receipt preference.");
 await db.runAsync("INSERT INTO receipt_preferences(business_id,auto_save) VALUES(?,?) ON CONFLICT(business_id) DO UPDATE SET auto_save=excluded.auto_save",[id,Number(value)]);
}
const amount=(n:number)=>{if(!Number.isSafeInteger(n)||n<0)throw Error("Invalid recorded receipt amount.");return n;};
export function receiptCashTotals(sale:ReportSale,settlement:ReceiptSettlement|null){
 const total=amount(sale.total_centavos),tender=amount(sale.tender_centavos),change=amount(sale.change_centavos);
 if(!settlement)return {total,adjustment:0,due:total,cash:tender,change};
 if(settlement.kind!=="deposit"&&settlement.kind!=="exchange")throw Error("Invalid recorded settlement.");
 const adj=amount(settlement.adjustment_centavos)*(settlement.kind==="exchange"?-1:1),due=total+adj,cash=amount(settlement.cash_centavos);
 if(!Number.isSafeInteger(due)||cash-adj!==tender||cash-due!==change)throw Error("Recorded cash settlement does not reconcile.");
 return {total,adjustment:adj,due,cash,change};
}
/** Read committed snapshots, never current catalog prices. Caller owns shared queue. */
export async function readReceiptDocument(db:CheckoutDatabase,businessId:string,identity:ReceiptIdentity):Promise<ReceiptDocument>{
 await active(db,businessId);
 const {source,id}=identity;
 if((source!=="legacy"&&source!=="universal")||!Number.isSafeInteger(id)||id<=0)throw Error("Invalid receipt identity.");
 const profile=await db.getFirstAsync<{name:string;address:string|null;contact:string|null;logo_uri:string|null}>("SELECT name,address,contact,logo_uri FROM business_profiles WHERE id=?",[businessId]);
 if(!profile)throw Error("Business unavailable.");
 const sale=await db.getFirstAsync<Omit<ReportSale,"source">>(source==="universal"?"SELECT id,invoice_no,created_at,total_centavos,tender_centavos,change_centavos FROM universal_sales WHERE business_id=? AND id=?":"SELECT id,invoice_no,COALESCE(created_at,'') created_at,CAST(ROUND(total_amount*100) AS INTEGER) total_centavos,CAST(ROUND(amount_tendered*100) AS INTEGER) tender_centavos,CAST(ROUND(change_amount*100) AS INTEGER) change_centavos FROM sales WHERE business_id=? AND id=?",[businessId,id]);
 if(!sale)throw Error("Sale is no longer available.");
 const lines=await readSaleDetails(db,businessId,source,id);
 if(!lines.length)throw Error("Receipt has no recorded lines.");
 const settlement=source==="universal"?await db.getFirstAsync<ReceiptSettlement>("SELECT s.kind,s.cash_centavos,s.adjustment_centavos,d.label deposit_label FROM checkout_settlements s LEFT JOIN container_deposits d ON d.business_id=s.business_id AND d.id=s.deposit_id WHERE s.business_id=? AND s.sale_id=?",[businessId,id]):null;
 const record={...sale,source};receiptCashTotals(record,settlement);
 for(const line of lines){amount(line.priceCentavos);amount(line.totalCentavos);}
 return {brand:{name:profile.name,address:profile.address,contact:profile.contact,logoUri:profile.logo_uri,sample:businessId.startsWith("demo-")},sale:record,lines,settlement};
}
