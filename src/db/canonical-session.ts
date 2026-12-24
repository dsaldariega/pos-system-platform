import {readCanonicalReports,readSaleDetails,type ReportSale} from "./canonical-reports";
import {readPendingCheckout,savePendingCheckout,resolvePendingCheckout,type PendingCheckout} from "./pending-checkout";
import type {CheckoutDatabase,CheckoutRequest} from "./universal-checkout";
import {createUniversalCheckout} from "./universal-checkout";
import {createCanonicalInventory} from "./canonical-inventory";
import {readCanonicalCatalog} from "./operational-catalog";
import {createWriteQueue} from "./write-queue";
/** One session owns a dedicated connection. All reads/writes share one queue. */
export function createCanonicalSession(db:CheckoutDatabase,businessId:string,queue=createWriteQueue()){
 const inventory=createCanonicalInventory(db,queue),checkout=createUniversalCheckout(db,queue,true);
 return {businessId,inventory,reports:()=>queue(()=>readCanonicalReports(db,businessId)),saleDetails:(source:ReportSale["source"],id:number)=>queue(()=>readSaleDetails(db,businessId,source,id)),pending:()=>queue(()=>readPendingCheckout(db,businessId)),prepare:(p:PendingCheckout)=>queue(()=>savePendingCheckout(db,businessId,p)),resolve:(id:string,cancel=false)=>queue(()=>resolvePendingCheckout(db,businessId,id,cancel)),catalog:()=>queue(()=>readCanonicalCatalog(db,businessId)),checkout:(r:Omit<CheckoutRequest,"businessId">)=>checkout({...r,businessId}),sales:()=>queue(()=>db.getAllAsync<{invoice_no:string;total_centavos:number;created_at:string}>("SELECT invoice_no,total_centavos,created_at FROM universal_sales WHERE business_id=? ORDER BY id DESC LIMIT 100",[businessId]))};
}
export type CanonicalSession=ReturnType<typeof createCanonicalSession>;
