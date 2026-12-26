import type {CheckoutDatabase} from "./universal-checkout";
import type {MigrationDatabase} from "./migrations";
import type {ReportSale,ReportActivity} from "./canonical-reports";
import {tablePage,TABLE_PAGE_SIZES,type TablePageSize} from "../components/table-pagination";
import {validPeriod,localDateKey} from "../features/pos/report-period";
type Params=(string|number|null)[];
export type HistoryFilter={search:string;from:string;to:string;kind:string};
export type HistoryPage<T>={rows:T[];count:number;page:number;totalCentavos:number};
export type ActivityRow=ReportActivity&{old_value:string;raw_details:string;id:number};
export type RefundMetrics={todayRefundCentavos:number;yesterdayRefundCentavos:number;monthRefundCentavos:number;previousMonthRefundCentavos:number};
export type SalesMetrics={todayCentavos:number;yesterdayCentavos:number;monthCentavos:number;previousMonthCentavos:number;todayCount:number;refunds?:RefundMetrics};
export function netSalesMetrics(metrics:SalesMetrics){const r=metrics.refunds;return {today:metrics.todayCentavos-(r?.todayRefundCentavos??0),yesterday:metrics.yesterdayCentavos-(r?.yesterdayRefundCentavos??0),month:metrics.monthCentavos-(r?.monthRefundCentavos??0),previousMonth:metrics.previousMonthCentavos-(r?.previousMonthRefundCentavos??0)};}
export type HistorySummary=SalesMetrics&{categorySales:{category:string;total:number}[];sales:ReportSale[]};
export const EMPTY_HISTORY_FILTER:HistoryFilter={search:"",from:"",to:"",kind:"All"};
export async function createHistoryIndexes(db:MigrationDatabase){
 await db.execAsync(`CREATE INDEX IF NOT EXISTS idx_sales_business_date ON sales(business_id,created_at DESC,id DESC);
 CREATE INDEX IF NOT EXISTS idx_sale_items_business_sale ON sale_items(business_id,sale_id,id);
 CREATE INDEX IF NOT EXISTS idx_audit_business_date ON audit_logs(business_id,timestamp DESC,id DESC);
 CREATE INDEX IF NOT EXISTS idx_universal_sales_business_date ON universal_sales(business_id,created_at DESC,id DESC);
 CREATE INDEX IF NOT EXISTS idx_stock_movements_business_date ON stock_movements(business_id,created_at DESC,id DESC);`);
}
async function engine(db:CheckoutDatabase,id:string){
 const rows=await db.getAllAsync<{id:string;operational_engine:string}>("SELECT id,operational_engine FROM business_profiles LIMIT 2");
 if(rows.length!==1||rows[0].id!==id)throw Error("Active business changed.");
 if(rows[0].operational_engine!=="legacy"&&rows[0].operational_engine!=="universal")throw Error("Unknown POS engine.");
 return rows[0].operational_engine;
}
const legacySales="SELECT business_id,id,invoice_no,COALESCE(created_at,'') created_at,CAST(ROUND(total_amount*100) AS INTEGER) total_centavos,CAST(ROUND(amount_tendered*100) AS INTEGER) tender_centavos,CAST(ROUND(change_amount*100) AS INTEGER) change_centavos,'legacy' source FROM sales WHERE business_id=?";
const universalSales="SELECT business_id,id,invoice_no,created_at,total_centavos,tender_centavos,change_centavos,'universal' source FROM universal_sales WHERE business_id=?";
const legacyActivity="SELECT id,'legacy:'||id key,COALESCE(timestamp,'') created_at,product_name name,action_type kind,COALESCE(delta_display,'') change,COALESCE(new_value,'') balance,COALESCE(reference_no,'') reference,CASE WHEN COALESCE(old_value,'')<>'' THEN 'Before: '||old_value||' · '||details ELSE details END details,COALESCE(old_value,'') old_value,details raw_details,'legacy' source FROM audit_logs WHERE business_id=?";
const universalActivity="SELECT m.id,'universal:'||m.id key,m.created_at,p.name,m.kind,CASE WHEN m.delta>0 THEN '+' ELSE '' END||CASE WHEN m.stock_unit='gram' THEN CAST(m.delta/1000.0 AS TEXT)||' kg' WHEN m.stock_unit='millimeter' THEN CAST(m.delta/1000.0 AS TEXT)||' m' WHEN m.stock_unit='milliliter' THEN CAST(m.delta/1000.0 AS TEXT)||' L' ELSE CAST(m.delta AS TEXT)||' pcs' END change,CASE WHEN m.stock_unit='gram' THEN CAST(m.balance_after/1000.0 AS TEXT)||' kg' WHEN m.stock_unit='millimeter' THEN CAST(m.balance_after/1000.0 AS TEXT)||' m' WHEN m.stock_unit='milliliter' THEN CAST(m.balance_after/1000.0 AS TEXT)||' L' ELSE CAST(m.balance_after AS TEXT)||' pcs' END balance,m.reference,'' details,'' old_value,'' raw_details,'universal' source FROM stock_movements m JOIN universal_products p ON p.business_id=m.business_id AND p.id=m.product_id WHERE m.business_id=?";
const catalogActivity="SELECT id,'catalog:'||id key,created_at,product_name name,kind,details change,new_value balance,reference,CASE WHEN old_value<>'' THEN 'Before: '||old_value||' · '||details ELSE details END details,old_value,details raw_details,'universal' source FROM catalog_activity WHERE business_id=?";
const refundActivity="SELECT r.id,'refund:'||r.id key,r.created_at,s.invoice_no name,'refund' kind,printf('PHP %.2f',-r.total_centavos/100.0) change,'' balance,'RF-'||r.id reference,r.reason details,'' old_value,r.reason raw_details,'universal' source FROM sale_refunds r JOIN universal_sales s ON s.business_id=r.business_id AND s.id=r.sale_id WHERE r.business_id=?";
function base(id:string,universal:boolean,activity:boolean){
 const sql=activity?legacyActivity:legacySales,extra=activity?universalActivity:universalSales;
 return {sql:sql+(universal?" UNION ALL "+extra+(activity?" UNION ALL "+catalogActivity+" UNION ALL "+refundActivity:""):""),params:universal?(activity?[id,id,id,id]:[id,id]):[id]};
}
function filters(id:string,f:HistoryFilter,activity:boolean,universal:boolean){
 if(!validPeriod(f.from,f.to))throw Error("Invalid date range.");
 const clauses:string[]=[],params:Params=[];
 if(f.from){clauses.push("date(h.created_at,'localtime')>=?");params.push(f.from);}
 if(f.to){clauses.push("date(h.created_at,'localtime')<=?");params.push(f.to);}
 if(activity&&f.kind!=="All"){clauses.push("h.kind=?");params.push(f.kind);}
 const q=f.search.trim().toLowerCase();
 if(q){
  if(activity){clauses.push("instr(lower(h.name||' '||h.kind||' '||h.reference||' '||h.details||' '||h.balance||' '||h.change),?)>0");params.push(q);}
  else{
   const itemSearch=(table:string,source:string)=>"(h.source='"+source+"' AND EXISTS(SELECT 1 FROM "+table+" i WHERE i.business_id=? AND i.sale_id=h.id AND instr(lower(i.product_name),?)>0))";
   clauses.push("(instr(lower(h.invoice_no||' '||h.created_at||' '||printf('₱%.2f',h.total_centavos/100.0)),?)>0 OR "+itemSearch("sale_items","legacy")+(universal?" OR "+itemSearch("universal_sale_items","universal"):"")+")");
   params.push(q,id,q);if(universal)params.push(id,q);
  }
 }
 return {where:clauses.length?" WHERE "+clauses.join(" AND "):"",params};
}
const order=" ORDER BY h.created_at DESC,h.id DESC,h.source ASC";
function safeAmount(n:number){if(!Number.isSafeInteger(n)||n<0)throw Error("Historical amount outside reporting range.");return n;}
async function queryRows<T>(db:CheckoutDatabase,id:string,f:HistoryFilter,activity:boolean,request?:{page:number;size:TablePageSize}):Promise<HistoryPage<T>>{
 const universal=await engine(db,id)==="universal";
 const b=base(id,universal,activity),w=filters(id,f,activity,universal),params=[...b.params,...w.params],from=" FROM ("+b.sql+") h"+w.where;
 const summary=await db.getFirstAsync<{count:number;total:number}>("SELECT COUNT(*) count,"+(activity?"0":"COALESCE(SUM(h.total_centavos),0)")+" total"+from,params);
 const count=summary?.count??0,totalCentavos=safeAmount(summary?.total??0);
 if(request&&!TABLE_PAGE_SIZES.includes(request.size))throw Error("Invalid page size.");
 const page=request?tablePage(count,request.size,request.page):null;
 const rows=await db.getAllAsync<T>("SELECT h.*"+from+order+(activity?",h.key ASC":"")+(page?" LIMIT ? OFFSET ?":""),page&&request?[...params,request.size,page.offset]:params);
 if(!activity&&rows.length){
  // Attach item summaries only for returned rows, not the entire history.
  const sales=rows as unknown as ReportSale[];
  for(const source of ["legacy","universal"] as const){
   const matching=sales.filter(s=>s.source===source);
   const table=source==="legacy"?"sale_items":"universal_sale_items",line=source==="legacy"?"id":"line_no";
   for(let offset=0;offset<matching.length;offset+=200){
    const batch=matching.slice(offset,offset+200),ids=batch.map(s=>s.id);
    const summary=await db.getAllAsync<{sale_id:number;item_count:number;items_summary:string}>("SELECT sale_id,COUNT(*) item_count,GROUP_CONCAT(product_name,', ') items_summary FROM (SELECT sale_id,product_name FROM "+table+" WHERE business_id=? AND sale_id IN ("+ids.map(()=>"?").join(",")+") ORDER BY sale_id,"+line+") GROUP BY sale_id",[id,...ids]);
    const lookup=new Map(summary.map(v=>[v.sale_id,v]));
    for(const s of batch){const v=lookup.get(s.id);s.item_count=v?.item_count??0;s.items_summary=v?.items_summary??"";}
   }
  }
 }

 return {rows,count,page:page?.page??0,totalCentavos};
}
export const readSalesPage=(db:CheckoutDatabase,id:string,f:HistoryFilter,page:number,size:TablePageSize)=>queryRows<ReportSale>(db,id,f,false,{page,size});
export const readActivityPage=(db:CheckoutDatabase,id:string,f:HistoryFilter,page:number,size:TablePageSize)=>queryRows<ActivityRow>(db,id,f,true,{page,size});
export const exportSalesRows=(db:CheckoutDatabase,id:string,f:HistoryFilter)=>queryRows<ReportSale>(db,id,f,false);
export const exportActivityRows=(db:CheckoutDatabase,id:string,f:HistoryFilter)=>queryRows<ActivityRow>(db,id,f,true);
export async function readActivityKinds(db:CheckoutDatabase,id:string){
 const b=base(id,await engine(db,id)==="universal",true);
 return db.getAllAsync<{kind:string;count:number}>("SELECT kind,COUNT(*) count FROM ("+b.sql+") GROUP BY kind ORDER BY kind",b.params);
}
/** Aggregate-only read for the operational header; no sale details or catalog queries. */
export async function readSalesMetrics(db:CheckoutDatabase,id:string,now=new Date()):Promise<SalesMetrics>{
 const universal=await engine(db,id)==="universal";
 const today=localDateKey(now),yesterday=localDateKey(new Date(now.getFullYear(),now.getMonth(),now.getDate()-1)),month=today.slice(0,7),previousMonth=localDateKey(new Date(now.getFullYear(),now.getMonth()-1,1)).slice(0,7);
 const start=localDateKey(new Date(now.getFullYear(),now.getMonth()-1,1));
 const next=localDateKey(new Date(now.getFullYear(),now.getMonth()+1,1));
 // Keep local date predicates consistent with historical reporting; index-range optimization is a separate profiling task.
 const b=base(id,universal,false);
 const metrics=await db.getFirstAsync<SalesMetrics>(`SELECT COALESCE(SUM(CASE WHEN date(created_at,'localtime')=? THEN total_centavos ELSE 0 END),0) todayCentavos,
 COALESCE(SUM(CASE WHEN date(created_at,'localtime')=? THEN total_centavos ELSE 0 END),0) yesterdayCentavos,
 COALESCE(SUM(CASE WHEN strftime('%Y-%m',created_at,'localtime')=? THEN total_centavos ELSE 0 END),0) monthCentavos,
 COALESCE(SUM(CASE WHEN strftime('%Y-%m',created_at,'localtime')=? THEN total_centavos ELSE 0 END),0) previousMonthCentavos,
 COALESCE(SUM(CASE WHEN date(created_at,'localtime')=? THEN 1 ELSE 0 END),0) todayCount FROM (${b.sql}) WHERE date(created_at,'localtime')>=? AND date(created_at,'localtime')<?`,[today,yesterday,month,previousMonth,today,...b.params,start,next]);
 if(!metrics)throw Error("Sales metrics unavailable.");
 for(const v of [metrics.todayCentavos,metrics.yesterdayCentavos,metrics.monthCentavos,metrics.previousMonthCentavos,metrics.todayCount])safeAmount(v);
 if(!universal)return metrics;
 const refunds=await db.getFirstAsync<RefundMetrics>(`SELECT COALESCE(SUM(CASE WHEN date(created_at,\'localtime\')=? THEN total_centavos ELSE 0 END),0) todayRefundCentavos,
 COALESCE(SUM(CASE WHEN date(created_at,\'localtime\')=? THEN total_centavos ELSE 0 END),0) yesterdayRefundCentavos,
 COALESCE(SUM(CASE WHEN strftime(\'%Y-%m\',created_at,\'localtime\')=? THEN total_centavos ELSE 0 END),0) monthRefundCentavos,
 COALESCE(SUM(CASE WHEN strftime(\'%Y-%m\',created_at,\'localtime\')=? THEN total_centavos ELSE 0 END),0) previousMonthRefundCentavos FROM sale_refunds WHERE business_id=? AND date(created_at,\'localtime\')>=? AND date(created_at,\'localtime\')<?`,[today,yesterday,month,previousMonth,id,start,next]);
 if(!refunds)throw Error("Refund metrics unavailable.");for(const v of Object.values(refunds))safeAmount(v);
 return {...metrics,refunds};
}
/** Gross receipts for a date range, independent of receipt search and pagination. */
export async function readPeriodGrossSales(db:CheckoutDatabase,id:string,from:string,to:string){
 const universal=await engine(db,id)==="universal",b=base(id,universal,false),w=filters(id,{search:"",from,to,kind:"All"},false,universal);
 const result=await db.getFirstAsync<{total:number}>("SELECT COALESCE(SUM(h.total_centavos),0) total FROM ("+b.sql+") h"+w.where,[...b.params,...w.params]);
 return safeAmount(result?.total??0);
}
export async function readHistoryDashboard(db:CheckoutDatabase,id:string,now=new Date()):Promise<HistorySummary>{
 const universal=await engine(db,id)==="universal",b=base(id,universal,false);
 const today=localDateKey(now),metrics=await readSalesMetrics(db,id,now);
 const legacy="SELECT COALESCE(NULLIF(trim(i.category),''),'Unclassified (historical)') category,CAST(ROUND(i.line_total*100) AS INTEGER) total FROM sale_items i JOIN sales s ON i.business_id=s.business_id AND i.sale_id=s.id WHERE s.business_id=? AND date(s.created_at,'localtime')=?";
 const current="SELECT COALESCE(NULLIF(trim(i.category_snapshot),''),'Unclassified (historical)') category,i.line_total_centavos total FROM universal_sale_items i JOIN universal_sales s ON i.business_id=s.business_id AND i.sale_id=s.id WHERE s.business_id=? AND date(s.created_at,'localtime')=?";
 const categorySales=await db.getAllAsync<{category:string;total:number}>("SELECT category,SUM(total) total FROM ("+legacy+(universal?" UNION ALL "+current:"")+") GROUP BY category ORDER BY total DESC",universal?[id,today,id,today]:[id,today]);
 for(const c of categorySales)safeAmount(c.total);
 const sales=await db.getAllAsync<ReportSale>("SELECT h.* FROM ("+b.sql+") h"+order+" LIMIT 8",b.params);
 for(const s of sales){
  const table=s.source==="legacy"?"sale_items":"universal_sale_items",line=s.source==="legacy"?"id":"line_no";
  const items=await db.getFirstAsync<{item_count:number;items_summary:string|null}>("SELECT COUNT(*) item_count,GROUP_CONCAT(product_name,', ') items_summary FROM (SELECT product_name FROM "+table+" WHERE business_id=? AND sale_id=? ORDER BY "+line+")",[id,s.id]);
  s.item_count=items?.item_count??0;s.items_summary=items?.items_summary??"";
 }
 return {...metrics,categorySales,sales};
}
