import {listSuppliers,purchaseHistory} from "./purchasing";
import {readWarrantyClaims,replaceWarrantyUnit,type WarrantyClaimRequest} from "./warranty-claims";
import {readSettlementRows} from "./checkout-settlement";
import {kitchenQueue,advanceKitchenOrder,type KitchenState} from "./kitchen-orders";
import {issueDeposit,returnDeposit,depositBalances} from "./container-deposits";
import {readSerialTables} from "./serial-inventory";
import {recordRefund,readRefundLines,readRefundSummary,type RefundRequest} from "./sale-refunds";
import {readPreparation} from "./preparation";
import {readSalesMetrics,readHistoryDashboard,readSalesPage,readActivityPage,readActivityKinds,exportSalesRows,exportActivityRows,type HistoryFilter} from "./history-query";
import type {TablePageSize} from "../components/table-pagination";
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
 return {businessId,inventory,suppliers:()=>queue(()=>listSuppliers(db,businessId)),purchases:(supplierId:number|null=null,page=0)=>queue(()=>purchaseHistory(db,businessId,supplierId,page)),warrantyClaims:()=>queue(()=>readWarrantyClaims(db,businessId)),replaceWarranty:(r:WarrantyClaimRequest)=>{const copy={...r};return queue(()=>replaceWarrantyUnit(db,businessId,copy));},settlements:()=>queue(()=>readSettlementRows(db,businessId)),kitchenQueue:()=>queue(()=>kitchenQueue(db,businessId)),advanceKitchen:(sale:number,expected:KitchenState)=>queue(()=>advanceKitchenOrder(db,businessId,sale,expected)),serialRecords:()=>queue(()=>readSerialTables(db,businessId)),depositBalances:()=>queue(()=>depositBalances(db,businessId)),issueDeposit:(r:Parameters<typeof issueDeposit>[2])=>{const copy={...r};return queue(()=>issueDeposit(db,businessId,copy));},returnDeposit:(r:Parameters<typeof returnDeposit>[2])=>{const copy={...r};return queue(()=>returnDeposit(db,businessId,copy));},refundLines:(id:number)=>queue(()=>readRefundLines(db,businessId,id)),refund:(request:RefundRequest)=>{const snapshot={...request,lines:request.lines.map(l=>({...l}))};return queue(()=>recordRefund(db,businessId,snapshot));},refundSummary:(from:string,to:string)=>queue(()=>readRefundSummary(db,businessId,from,to)),preparation:(productId:number)=>queue(()=>readPreparation(db,businessId,productId)),salesMetrics:()=>queue(()=>readSalesMetrics(db,businessId)),dashboard:()=>queue(()=>readHistoryDashboard(db,businessId)),salesPage:(f:HistoryFilter,page:number,size:TablePageSize)=>queue(()=>readSalesPage(db,businessId,f,page,size)),activityPage:(f:HistoryFilter,page:number,size:TablePageSize)=>queue(()=>readActivityPage(db,businessId,f,page,size)),activityKinds:()=>queue(()=>readActivityKinds(db,businessId)),exportSales:(f:HistoryFilter)=>queue(()=>exportSalesRows(db,businessId,f)),exportActivity:(f:HistoryFilter)=>queue(()=>exportActivityRows(db,businessId,f)),reports:()=>queue(()=>readCanonicalReports(db,businessId)),saleDetails:(source:ReportSale["source"],id:number)=>queue(()=>readSaleDetails(db,businessId,source,id)),pending:()=>queue(()=>readPendingCheckout(db,businessId)),prepare:(p:PendingCheckout)=>queue(()=>savePendingCheckout(db,businessId,p)),resolve:(id:string,cancel=false)=>queue(()=>resolvePendingCheckout(db,businessId,id,cancel)),catalog:()=>queue(()=>readCanonicalCatalog(db,businessId)),checkout:(r:Omit<CheckoutRequest,"businessId">)=>checkout({...r,businessId}),sales:()=>queue(()=>db.getAllAsync<{invoice_no:string;total_centavos:number;created_at:string}>("SELECT invoice_no,total_centavos,created_at FROM universal_sales WHERE business_id=? ORDER BY id DESC LIMIT 100",[businessId]))};
}
export type CanonicalSession=ReturnType<typeof createCanonicalSession>;
