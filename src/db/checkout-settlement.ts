import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {RefundRequest,RefundTables} from "./sale-refunds";
import type {DepositTables} from "./container-deposits";
import type {Row} from "./backup-format";
export type CheckoutSettlement={kind:"exchange";refund:Omit<RefundRequest,"requestId">;expectedRefundCentavos:number}|{kind:"deposit";label:string;quantity:number;unitCentavos:number};
export const SETTLEMENT_COLUMNS=["business_id","sale_id","kind","refund_id","deposit_id","cash_centavos","adjustment_centavos"] as const;
const whole=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
export function settlementAdjustment(s:CheckoutSettlement|undefined):number{
 if(!s)return 0;
 if(s.kind==="exchange"){if(!whole(s.expectedRefundCentavos)||!s.expectedRefundCentavos||!s.refund||!Array.isArray(s.refund.lines))throw Error("Invalid exchange credit.");return -s.expectedRefundCentavos;}
 if(s.kind!=="deposit"||typeof s.label!=="string"||!s.label.trim()||s.label.trim().length>120||!whole(s.quantity)||!s.quantity||!whole(s.unitCentavos)||!s.unitCentavos||!whole(s.quantity*s.unitCentavos))throw Error("Invalid deposit amount.");
 return s.quantity*s.unitCentavos;
}
export function snapshotSettlement(s:CheckoutSettlement|undefined):CheckoutSettlement|undefined{
 if(!s)return undefined;settlementAdjustment(s);
 return s.kind==="deposit"?{kind:"deposit",label:s.label.trim(),quantity:s.quantity,unitCentavos:s.unitCentavos}:{kind:"exchange",refund:{saleId:s.refund.saleId,reason:s.refund.reason.trim(),lines:s.refund.lines.map(l=>({lineNo:l.lineNo,restock:l.restock,...(l.quantity===undefined?{}:{quantity:l.quantity})})).sort((a,b)=>a.lineNo-b.lineNo)},expectedRefundCentavos:s.expectedRefundCentavos};
}
export function settlementTender(total:number,cash:number,s:CheckoutSettlement|undefined){
 const adjustment=settlementAdjustment(s),due=total+adjustment,tender=cash-adjustment;
 if(!whole(cash)||!Number.isSafeInteger(due)||!whole(tender)||tender<total||(due<=0&&cash!==0))throw Error("Invalid or insufficient cash settlement.");
 return {tender,due,change:tender-total};
}
export async function createSettlementSchema(db:MigrationDatabase){await db.execAsync(`CREATE TABLE IF NOT EXISTS checkout_settlements(business_id TEXT NOT NULL,sale_id INTEGER NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('exchange','deposit')),refund_id INTEGER,deposit_id INTEGER,cash_centavos INTEGER NOT NULL CHECK(cash_centavos>=0),adjustment_centavos INTEGER NOT NULL CHECK(adjustment_centavos>0),PRIMARY KEY(business_id,sale_id),UNIQUE(business_id,refund_id),UNIQUE(business_id,deposit_id),FOREIGN KEY(business_id,sale_id) REFERENCES universal_sales(business_id,id),FOREIGN KEY(business_id,refund_id) REFERENCES sale_refunds(business_id,id),FOREIGN KEY(business_id,deposit_id) REFERENCES container_deposits(business_id,id),CHECK((kind='exchange' AND refund_id IS NOT NULL AND deposit_id IS NULL) OR (kind='deposit' AND refund_id IS NULL AND deposit_id IS NOT NULL)));`);}
export async function readSettlementRows(db:CheckoutDatabase,b:string){return db.getAllAsync<Row>("SELECT "+SETTLEMENT_COLUMNS.join(",")+" FROM checkout_settlements WHERE business_id=? ORDER BY sale_id",[b]);}
export async function insertSettlementRows(db:CheckoutDatabase,rows:readonly Row[]){for(const row of rows)await db.runAsync("INSERT INTO checkout_settlements("+SETTLEMENT_COLUMNS.join(",")+") VALUES(?,?,?,?,?,?,?)",SETTLEMENT_COLUMNS.map(k=>row[k]));}
export async function deleteSettlementRows(db:CheckoutDatabase,b:string){await db.runAsync("DELETE FROM checkout_settlements WHERE business_id=?",[b]);}
export function validateSettlementRows(input:unknown,b:string,sales:readonly Row[],refunds:RefundTables|undefined,deposits:DepositTables|undefined):Row[]{
 if(!Array.isArray(input))throw Error("Invalid checkout settlements.");
 const saleMap=new Map(sales.map(r=>[r.id,r])),refundMap=new Map((refunds?.refunds??[]).map(r=>[r.id,r])),depositMap=new Map((deposits?.issues??[]).map(r=>[r.id,r])),seen=new Set<number>(),usedRefunds=new Set<number>(),usedDeposits=new Set<number>();
 for(const row of input){
  if(!row||typeof row!=="object"||Object.keys(row).length!==SETTLEMENT_COLUMNS.length||!SETTLEMENT_COLUMNS.every(k=>Object.prototype.hasOwnProperty.call(row,k))||row.business_id!==b||!whole(row.sale_id)||seen.has(row.sale_id)||!whole(row.cash_centavos)||!whole(row.adjustment_centavos)||!row.adjustment_centavos)throw Error("Invalid checkout settlement.");
  const sale=saleMap.get(row.sale_id);if(!sale||typeof sale.request_payload!=="string")throw Error("Settlement receipt missing.");
  const payload=JSON.parse(sale.request_payload),s=snapshotSettlement(payload[2]);if(!s||payload[0]!==row.cash_centavos||s.kind!==row.kind||Math.abs(settlementAdjustment(s))!==row.adjustment_centavos)throw Error("Settlement snapshot mismatch.");
  const quote=settlementTender(Number(sale.total_centavos),row.cash_centavos,s);if(quote.tender!==sale.tender_centavos||quote.change!==sale.change_centavos)throw Error("Settlement cash mismatch.");
  if(s.kind==="exchange"){const refund=refundMap.get(row.refund_id);if(row.deposit_id!==null||!refund||usedRefunds.has(Number(row.refund_id))||refund.sale_id!==s.refund.saleId||Number(refund.sale_id)>=row.sale_id||refund.total_centavos!==s.expectedRefundCentavos||refund.request_id!=="exchange:"+sale.request_id||refund.request_payload!==JSON.stringify([s.refund.saleId,s.refund.reason,s.refund.lines.map(l=>l.quantity===undefined?[l.lineNo,l.restock]:[l.lineNo,l.restock,l.quantity])]))throw Error("Exchange credit mismatch.");usedRefunds.add(Number(row.refund_id));}
  else{const deposit=depositMap.get(row.deposit_id);if(row.refund_id!==null||!deposit||usedDeposits.has(Number(row.deposit_id))||deposit.request_id!=="checkout:"+sale.request_id||deposit.label!==s.label||deposit.quantity!==s.quantity||deposit.unit_centavos!==s.unitCentavos)throw Error("Deposit settlement mismatch.");usedDeposits.add(Number(row.deposit_id));}
  seen.add(row.sale_id);
 }
 for(const sale of sales){if(typeof sale.request_payload!=="string")continue;const p=JSON.parse(sale.request_payload);if(Array.isArray(p)&&p[2]!==undefined&&!seen.has(Number(sale.id)))throw Error("Missing checkout settlement.");}
 return input as Row[];
}
