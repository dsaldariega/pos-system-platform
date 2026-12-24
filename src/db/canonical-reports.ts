import type {CheckoutDatabase} from "./universal-checkout";
import {readEngine} from "./engine-selection";
import {sumCentavos,type StockUnit} from "../domain/selling";
export type ReportSale={id:number;invoice_no:string;created_at:string;total_centavos:number;tender_centavos:number;change_centavos:number;source:"legacy"|"universal"};
export type ReportMovement={id:number;name:string;stock_unit:StockUnit;kind:string;delta:number;balance_after:number;reference:string;created_at:string};
export type CanonicalReports={sales:ReportSale[];movements:ReportMovement[];todayCentavos:number;monthCentavos:number;todayCount:number;yesterdayCentavos:number;previousMonthCentavos:number};
const cents=(n:number)=>{const v=Math.round(n*100);if(!Number.isSafeInteger(v)||v<0)throw Error("Historical amount outside reporting range.");return v;};
export async function readCanonicalReports(db:CheckoutDatabase,businessId:string,now=new Date()):Promise<CanonicalReports>{
 if(await readEngine(db,businessId)!=="universal")throw Error("Universal reports are not active.");
 const legacy=await db.getAllAsync<{id:number;invoice_no:string;created_at:string;total_amount:number;amount_tendered:number;change_amount:number}>("SELECT id,invoice_no,created_at,total_amount,amount_tendered,change_amount FROM sales WHERE business_id=?",[businessId]);
 const current=await db.getAllAsync<Omit<ReportSale,"source">>("SELECT id,invoice_no,created_at,total_centavos,tender_centavos,change_centavos FROM universal_sales WHERE business_id=?",[businessId]);
 const sales:ReportSale[]=[...legacy.map(s=>({id:s.id,invoice_no:s.invoice_no,created_at:s.created_at,total_centavos:cents(s.total_amount),tender_centavos:cents(s.amount_tendered),change_centavos:cents(s.change_amount),source:"legacy" as const})),...current.map(s=>({...s,source:"universal" as const}))];
 sales.sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id-a.id);
 const day=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
 const localDay=(s:string)=>{const d=new Date(s.includes("T")?s:s.replace(" ","T")+"Z");return Number.isNaN(d.getTime())?"":day(d);};
 const today=day(now),month=today.slice(0,7),daily=sales.filter(s=>localDay(s.created_at)===today);
 const yesterday=new Date(now.getFullYear(),now.getMonth(),now.getDate()-1),previousMonth=new Date(now.getFullYear(),now.getMonth()-1,1);
 const yesterdayCentavos=sumCentavos(sales.filter(s=>localDay(s.created_at)===day(yesterday)).map(s=>s.total_centavos));
 const previousMonthCentavos=sumCentavos(sales.filter(s=>localDay(s.created_at).startsWith(day(previousMonth).slice(0,7))).map(s=>s.total_centavos));
 const movements=await db.getAllAsync<ReportMovement>("SELECT m.id,p.name,m.stock_unit,m.kind,m.delta,m.balance_after,m.reference,m.created_at FROM stock_movements m JOIN universal_products p ON p.business_id=m.business_id AND p.id=m.product_id WHERE m.business_id=? ORDER BY m.id DESC",[businessId]);
 return {sales,movements,yesterdayCentavos,previousMonthCentavos,todayCentavos:sumCentavos(daily.map(s=>s.total_centavos)),monthCentavos:sumCentavos(sales.filter(s=>localDay(s.created_at).startsWith(month)).map(s=>s.total_centavos)),todayCount:daily.length};
}
