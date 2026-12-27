import {insertBoundRows} from "./bulk-insert";
import type {CheckoutDatabase} from "./universal-checkout";
import type {CatalogDraft} from "./canonical-inventory";
import {quoteOperationalOption} from "../domain/agrivet-selling";
import {sumCentavos} from "../domain/selling";
import {DEMO_DAYS,demoCalendarDay,demoTimestamp} from "../templates/demo-history";

/** Synthetic history for a newly created sample business only. Caller owns the transaction. */
export async function insertUniversalDemoHistory(db:CheckoutDatabase,businessId:string,products:readonly CatalogDraft[],now=new Date(),days=DEMO_DAYS){
 const profiles=await db.getAllAsync<{id:string;name:string;template_id:string;operational_engine:string}>("SELECT id,name,template_id,operational_engine FROM business_profiles");
 if(!businessId.startsWith("demo-")||profiles.length!==1||profiles[0].id!==businessId||!profiles[0].name.startsWith("DEMO")||profiles[0].operational_engine!=="universal")throw Error("Fresh universal sample business required.");
 if(!Number.isInteger(days)||days<1||days>DEMO_DAYS||!Number.isFinite(now.getTime()))throw Error("Invalid sample period.");
 if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM universal_sales WHERE business_id=?",[businessId]))?.n)throw Error("Sample history already exists.");
 const rows=await db.getAllAsync<{id:number;sku:string;stock_units:number}>("SELECT id,sku,stock_units FROM universal_products WHERE business_id=?",[businessId]);
 const bySku=new Map(rows.map(p=>[p.sku,p]));
 if(!products.length||rows.length!==products.length||products.some(p=>!bySku.has(p.sku.trim())))throw Error("Sample catalog mismatch.");
 const start=demoTimestamp(demoCalendarDay(now,days-1));
 await db.runAsync("UPDATE stock_movements SET created_at=? WHERE business_id=?",[start,businessId]);
 await db.runAsync("UPDATE catalog_activity SET created_at=? WHERE business_id=? AND reference='Business setup'",[start,businessId]);
 type Value=string|number|null;
 const sales:Value[][]=[],items:Value[][]=[],movements:Value[][]=[];
 async function flush(){
  await insertBoundRows(db,"INSERT INTO universal_sales(business_id,id,request_id,invoice_no,total_centavos,tender_centavos,change_centavos,created_at,request_payload) VALUES",9,sales);
  await insertBoundRows(db,"INSERT INTO universal_sale_items(business_id,sale_id,line_no,product_id,product_name,option_label,stock_unit,stock_units,price_centavos,line_total_centavos,category_snapshot) VALUES",11,items);
  await insertBoundRows(db,"INSERT INTO stock_movements(business_id,product_id,stock_unit,kind,delta,balance_after,reference,created_at) VALUES",8,movements);
  sales.length=items.length=movements.length=0;
 }
 let seed=20261224,id=0;
 const random=(n:number)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 for(let day=days-1;day>=0;day--){
  const date=demoCalendarDay(now,day),count=3+random(5);
  for(let j=0;j<count;j++){
   date.setHours(8+j,random(60),0,0);if(date>now)continue;
   const used=new Set<string>();
   const lines:{p:CatalogDraft;row:typeof rows[number];option:CatalogDraft["options"][number];mode:"quantity"|"value";quote:ReturnType<typeof quoteOperationalOption>}[]=[];
   const n=1+random(3);
   for(let k=0;k<n;k++){
    const p=products[random(products.length)],sku=p.sku.trim();if(used.has(sku))continue;used.add(sku);
    const option=p.options[random(p.options.length)];
    const mode=p.allowValueSale&&option.id==="kilo"&&random(3)===0?"value":"quantity";
    const input=mode==="value"?(50+random(16)*25)*100:option.stockUnit==="piece"?1+random(5):option.id==="sack"?(1+random(2))*1000:(1+random(20))*250;
    const quote=quoteOperationalOption(option,input,mode,option.stockUnit==="gram");
    lines.push({p,row:bySku.get(sku)!,option,mode,quote});
   }
   if(!lines.length)continue;
   const time=demoTimestamp(date),invoice="DEMO-"+String(++id).padStart(6,"0"),requestId="sample-"+id;
   const total=sumCentavos(lines.map(l=>l.quote.lineTotalCentavos)),tender=Math.ceil(total/5000)*5000;
   const payload=JSON.stringify([tender,lines.map(l=>[l.row.id,l.option.id,l.quote.inputUnits,l.option.priceCentavos,l.mode,l.option.stockPerOption,l.option.quantityScale])]);
   sales.push([businessId,id,requestId,invoice,total,tender,tender-total,time,payload]);
   for(const [i,l] of lines.entries()){
    const {p,row,option,quote}=l;
    if(!p.service&&row.stock_units<quote.stockUnits){
     const restock=Math.max(quote.stockUnits-row.stock_units,p.stockUnit==="piece"?40+random(5)*10:100000+random(5)*25000);
     row.stock_units+=restock;
     movements.push([businessId,row.id,p.stockUnit,"restock",restock,row.stock_units,"Sample delivery",time]);
    }
    if(!p.service)row.stock_units-=quote.stockUnits;
    items.push([businessId,id,i+1,row.id,p.name.trim(),p.service?"Service":option.label,p.stockUnit,quote.stockUnits,option.priceCentavos,quote.lineTotalCentavos,p.category.trim()]);
    if(!p.service)movements.push([businessId,row.id,p.stockUnit,"sale",-quote.stockUnits,row.stock_units,invoice,time]);
   }
  }
  // Bounded batches preserve movement order, keep memory bounded and yield between writes.
  if(sales.length>=100||day===0)await flush();
 }
 for(const row of rows)await db.runAsync("UPDATE universal_products SET stock_units=? WHERE business_id=? AND id=?",[row.stock_units,businessId,row.id]);
}
