import {formatStock} from "../domain/selling";
import {localDateKey as day,reportDate as localDay} from "../features/pos/report-period";
import type {CheckoutDatabase} from "./universal-checkout";
import {readEngine} from "./engine-selection";
import {sumCentavos,type StockUnit} from "../domain/selling";
export type ReportSale={id:number;invoice_no:string;created_at:string;total_centavos:number;tender_centavos:number;change_centavos:number;source:"legacy"|"universal";item_count?:number;items_summary?:string};
export type ReportMovement={id:number;name:string;stock_unit:StockUnit;kind:string;delta:number;balance_after:number;reference:string;created_at:string};
export type ReportActivity={key:string;created_at:string;name:string;kind:string;change:string;balance:string;reference:string;details:string;source:"legacy"|"universal"};
export type CanonicalReports={activity:ReportActivity[];sales:ReportSale[];movements:ReportMovement[];todayCentavos:number;monthCentavos:number;todayCount:number;yesterdayCentavos:number;previousMonthCentavos:number;categorySales:{category:string;total:number}[]};
const cents=(n:number)=>{const v=Math.round(n*100);if(!Number.isSafeInteger(v)||v<0)throw Error("Historical amount outside reporting range.");return v;};
export async function readCanonicalReports(db:CheckoutDatabase,businessId:string,now=new Date()):Promise<CanonicalReports>{
 if(await readEngine(db,businessId)!=="universal")throw Error("Universal reports are not active.");
 const legacy=await db.getAllAsync<{id:number;invoice_no:string;created_at:string;total_amount:number;amount_tendered:number;change_amount:number}>("SELECT id,invoice_no,created_at,total_amount,amount_tendered,change_amount FROM sales WHERE business_id=?",[businessId]);
 const current=await db.getAllAsync<Omit<ReportSale,"source">>("SELECT id,invoice_no,created_at,total_centavos,tender_centavos,change_centavos FROM universal_sales WHERE business_id=?",[businessId]);
 const sales:ReportSale[]=[...legacy.map(s=>({id:s.id,invoice_no:s.invoice_no,created_at:s.created_at,total_centavos:cents(s.total_amount),tender_centavos:cents(s.amount_tendered),change_centavos:cents(s.change_amount),source:"legacy" as const})),...current.map(s=>({...s,source:"universal" as const}))];
 sales.sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id-a.id);
 const today=day(now),month=today.slice(0,7),daily=sales.filter(s=>localDay(s.created_at)===today);
 const yesterday=new Date(now.getFullYear(),now.getMonth(),now.getDate()-1),previousMonth=new Date(now.getFullYear(),now.getMonth()-1,1);
 const yesterdayCentavos=sumCentavos(sales.filter(s=>localDay(s.created_at)===day(yesterday)).map(s=>s.total_centavos));
 const previousMonthCentavos=sumCentavos(sales.filter(s=>localDay(s.created_at).startsWith(day(previousMonth).slice(0,7))).map(s=>s.total_centavos));
 const historic=await db.getAllAsync<{sale_id:number;product_name:string;category:string;amount:number;created_at:string}>("SELECT i.sale_id,i.product_name,i.category,i.line_total amount,s.created_at FROM sale_items i JOIN sales s ON s.business_id=i.business_id AND s.id=i.sale_id WHERE i.business_id=?",[businessId]);
 const snapshots=await db.getAllAsync<{sale_id:number;product_name:string;category:string|null;amount:number;created_at:string}>("SELECT i.sale_id,i.product_name,i.category_snapshot category,i.line_total_centavos amount,s.created_at FROM universal_sale_items i JOIN universal_sales s ON s.business_id=i.business_id AND s.id=i.sale_id WHERE i.business_id=?",[businessId]);
 const summary=new Map<string,string[]>();
 for(const [source,rows] of [["legacy",historic],["universal",snapshots]] as const){
  for(const row of rows){const key=source+":"+row.sale_id,names=summary.get(key)??[];names.push(row.product_name);summary.set(key,names);}
 }
 for(const sale of sales){const names=summary.get(sale.source+":"+sale.id)??[];sale.item_count=names.length;sale.items_summary=names.join(", ");}
 const grouped=new Map<string,number[]>();
 for(const row of [...historic.map(v=>({...v,amount:cents(v.amount)})),...snapshots]){if(localDay(row.created_at)!==today)continue;const key=row.category?.trim()||"Unclassified (historical)";const amounts=grouped.get(key)??[];amounts.push(row.amount);grouped.set(key,amounts);}
 const categorySales=[...grouped].map(([category,amounts])=>({category,total:sumCentavos(amounts)})).sort((a,b)=>b.total-a.total);
 const movements=await db.getAllAsync<ReportMovement>("SELECT m.id,p.name,m.stock_unit,m.kind,m.delta,m.balance_after,m.reference,m.created_at FROM stock_movements m JOIN universal_products p ON p.business_id=m.business_id AND p.id=m.product_id WHERE m.business_id=? ORDER BY m.id DESC",[businessId]);
 const legacyActivity=await db.getAllAsync<{id:number;timestamp:string;action_type:string;product_name:string;reference_no:string|null;old_value:string|null;new_value:string|null;delta_display:string|null;details:string}>("SELECT id,timestamp,action_type,product_name,reference_no,old_value,new_value,delta_display,details FROM audit_logs WHERE business_id=?",[businessId]);
 const display=(n:number,unit:StockUnit)=>formatStock(n,unit);
 const activity:ReportActivity[]=[...legacyActivity.map(m=>({key:"legacy:"+m.id,created_at:m.timestamp??"",name:m.product_name,kind:m.action_type,change:m.delta_display??"",balance:m.new_value??"",reference:m.reference_no??"",details:[m.old_value?"Before: "+m.old_value:"",m.details].filter(Boolean).join(" · "),source:"legacy" as const})),...movements.map(m=>({key:"universal:"+m.id,created_at:m.created_at,name:m.name,kind:m.kind,change:(m.delta>0?"+":"")+display(m.delta,m.stock_unit),balance:display(m.balance_after,m.stock_unit),reference:m.reference,details:"",source:"universal" as const}))];
 const events=await db.getAllAsync<ReportActivity>("SELECT 'catalog:'||id key,created_at,product_name name,kind,details change,new_value balance,reference,CASE WHEN old_value<>'' THEN 'Before: '||old_value||' · '||details ELSE details END details,'universal' source FROM catalog_activity WHERE business_id=?",[businessId]);
 activity.push(...events);
 activity.sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.key.localeCompare(a.key));
 return {sales,movements,activity,categorySales,yesterdayCentavos,previousMonthCentavos,todayCentavos:sumCentavos(daily.map(s=>s.total_centavos)),monthCentavos:sumCentavos(sales.filter(s=>localDay(s.created_at).startsWith(month)).map(s=>s.total_centavos)),todayCount:daily.length};
}

export type ReportLine={lineNo:number;productName:string;category:string|null;optionLabel:string;stockLabel:string;priceCentavos:number;totalCentavos:number};
export async function readSaleDetails(db:CheckoutDatabase,businessId:string,source:ReportSale["source"],id:number):Promise<ReportLine[]>{
 const active=await readEngine(db,businessId);
 if(source==="universal"&&active!=="universal")throw Error("Universal reports are not active.");
 if(!Number.isSafeInteger(id)||id<=0)throw Error("Invalid sale ID.");
 if(source==="legacy"){
 const rows=await db.getAllAsync<{id:number;product_name:string;category:string;sale_mode:string;quantity_kg:number;unit_price:number;line_total:number}>("SELECT id,product_name,category,sale_mode,quantity_kg,unit_price,line_total FROM sale_items WHERE business_id=? AND sale_id=? ORDER BY id",[businessId,id]);
 return rows.map((v,i)=>({lineNo:i+1,productName:v.product_name,category:v.category||null,optionLabel:v.sale_mode,stockLabel:v.quantity_kg+" kg",priceCentavos:cents(v.unit_price),totalCentavos:cents(v.line_total)}));
 }
 if(source!=="universal")throw Error("Unknown sale source.");
 const rows=await db.getAllAsync<{line_no:number;product_name:string;category_snapshot:string|null;option_label:string;stock_unit:StockUnit;stock_units:number;price_centavos:number;line_total_centavos:number}>("SELECT line_no,product_name,category_snapshot,option_label,stock_unit,stock_units,price_centavos,line_total_centavos FROM universal_sale_items WHERE business_id=? AND sale_id=? ORDER BY line_no",[businessId,id]);
 return rows.map(v=>({lineNo:v.line_no,productName:v.product_name,category:v.category_snapshot,optionLabel:v.option_label,stockLabel:formatStock(v.stock_units,v.stock_unit),priceCentavos:v.price_centavos,totalCentavos:v.line_total_centavos}));
}
