import {getDb} from "./database";
import {serializeWrite} from "./write-queue";
import {readHistoryDashboard,readSalesPage,readActivityPage,readActivityKinds,exportSalesRows,exportActivityRows,type HistoryFilter} from "./history-query";
import {readSaleDetails,type ReportSale} from "./canonical-reports";
import type {TablePageSize} from "../components/table-pagination";
export function createHistoryRepository(id:string){
 return {
 dashboard:()=>serializeWrite(async()=>readHistoryDashboard(await getDb(),id)),
 salesPage:(f:HistoryFilter,page:number,size:TablePageSize)=>serializeWrite(async()=>readSalesPage(await getDb(),id,f,page,size)),
 activityPage:(f:HistoryFilter,page:number,size:TablePageSize)=>serializeWrite(async()=>readActivityPage(await getDb(),id,f,page,size)),
 activityKinds:()=>serializeWrite(async()=>readActivityKinds(await getDb(),id)),
 exportSales:(f:HistoryFilter)=>serializeWrite(async()=>exportSalesRows(await getDb(),id,f)),
 exportActivity:(f:HistoryFilter)=>serializeWrite(async()=>exportActivityRows(await getDb(),id,f)),
 saleDetails:(source:ReportSale["source"],saleId:number)=>serializeWrite(async()=>readSaleDetails(await getDb(),id,source,saleId))
 };
}
export type HistoryRepository=ReturnType<typeof createHistoryRepository>;
