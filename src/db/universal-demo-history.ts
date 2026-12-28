import {allocateCost,combinedCost} from "./profit-core";
import {localDateKey} from "../features/pos/report-period";
import {readCanonicalCatalog} from "./operational-catalog";
import {appendCanonicalLine,checkoutLines,canonicalTotal} from "../features/pos/canonical-cart";
import {holdOrder} from "./held-orders";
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
 const sales:Value[][]=[],items:Value[][]=[],movements:Value[][]=[],purchases:Value[][]=[],costs:Value[][]=[],registers:Value[][]=[],cash:Value[][]=[],expenses:Value[][]=[];
 const suppliers=["DEMO Wholesale Supply","DEMO Local Distributor","DEMO Specialty Supplier"];
 await insertBoundRows(db,"INSERT INTO suppliers(business_id,id,name,contact,notes,archived) VALUES",6,suppliers.map((name,i)=>[businessId,i+1,name,"","Synthetic supplier",0]));
 const pool=new Map<number,number|null>();
 const costFor=(p:CatalogDraft,quantity:number)=>{const o=p.options[0];return Math.max(1,Math.floor(o.priceCentavos*quantity/o.stockPerOption*0.65));};
 const supplierFor=(id:number)=>id%suppliers.length+1;
 const opening=await db.getAllAsync<{id:number;product_id:number;delta:number}>("SELECT id,product_id,delta FROM stock_movements WHERE business_id=? AND kind='restock' ORDER BY id",[businessId]);
 const draftById=new Map(products.map(p=>[bySku.get(p.sku.trim())!.id,p]));
 for(const m of opening){const p=draftById.get(m.product_id)!;const cost=costFor(p,m.delta),supplier=supplierFor(m.product_id);pool.set(m.product_id,cost);purchases.push([businessId,m.id,supplier,suppliers[supplier-1],cost]);}
 let movementId=(await db.getFirstAsync<{n:number}>("SELECT COALESCE(MAX(id),0) n FROM stock_movements"))!.n,sessionId=0,cashId=0,expenseId=0;
 async function flush(){
  await insertBoundRows(db,"INSERT INTO universal_sales(business_id,id,request_id,invoice_no,total_centavos,tender_centavos,change_centavos,created_at,request_payload) VALUES",9,sales);
  await insertBoundRows(db,"INSERT INTO universal_sale_items(business_id,sale_id,line_no,product_id,product_name,option_label,stock_unit,stock_units,price_centavos,line_total_centavos,category_snapshot) VALUES",11,items);
  await insertBoundRows(db,"INSERT INTO stock_movements(id,business_id,product_id,stock_unit,kind,delta,balance_after,reference,created_at) VALUES",9,movements);
  await insertBoundRows(db,"INSERT INTO purchase_receipts(business_id,movement_id,supplier_id,supplier_name,total_centavos) VALUES",5,purchases);
  await insertBoundRows(db,"INSERT INTO sale_costs(business_id,sale_id,line_no,cost_centavos) VALUES",4,costs);
  await insertBoundRows(db,"INSERT INTO cash_sessions(business_id,id,day,opened_at,opening,start_sale,start_refund,start_issue,start_return,closed_at,actual,end_sale,end_refund,end_issue,end_return,expected,close_note) VALUES",17,registers);
  await insertBoundRows(db,"INSERT INTO cash_movements(business_id,id,session_id,kind,amount,reason,created_at) VALUES",7,cash);
  await insertBoundRows(db,"INSERT INTO operating_expenses(business_id,id,expense_day,category,description,amount_centavos,created_at) VALUES",7,expenses);
  sales.length=items.length=movements.length=purchases.length=costs.length=registers.length=cash.length=expenses.length=0;
 }
 let seed=20261224,id=0;
 const random=(n:number)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 for(let day=days-1;day>=0;day--){
  const date=demoCalendarDay(now,day),count=3+random(5),startSale=id;let dailySales=0;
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
   dailySales+=total;
   const payload=JSON.stringify([tender,lines.map(l=>[l.row.id,l.option.id,l.quote.inputUnits,l.option.priceCentavos,l.mode,l.option.stockPerOption,l.option.quantityScale])]);
   sales.push([businessId,id,requestId,invoice,total,tender,tender-total,time,payload]);
   for(const [i,l] of lines.entries()){
    const {p,row,option,quote}=l;
    if(!p.service&&row.stock_units<quote.stockUnits){
     const restock=Math.max(quote.stockUnits-row.stock_units,p.stockUnit==="piece"?40+random(5)*10:100000+random(5)*25000);
     row.stock_units+=restock;
     const cost=costFor(p,restock),supplier=supplierFor(row.id);pool.set(row.id,combinedCost([pool.get(row.id)??(row.stock_units===restock?0:null),cost]));
     movements.push([++movementId,businessId,row.id,p.stockUnit,"restock",restock,row.stock_units,"Sample delivery",time]);
     purchases.push([businessId,movementId,supplier,suppliers[supplier-1],cost]);
    }
    if(!p.service){const value=pool.get(row.id)??null,cost=allocateCost(value,row.stock_units,quote.stockUnits);row.stock_units-=quote.stockUnits;pool.set(row.id,row.stock_units===0?0:value===null||cost===null?null:value-cost);if(cost!==null)costs.push([businessId,id,i+1,cost]);}
    items.push([businessId,id,i+1,row.id,p.name.trim(),p.service?"Service":option.label,p.stockUnit,quote.stockUnits,option.priceCentavos,quote.lineTotalCentavos,p.category.trim()]);
    if(!p.service)movements.push([++movementId,businessId,row.id,p.stockUnit,"sale",-quote.stockUnits,row.stock_units,invoice,time]);
   }
  }
  const sessionDay=localDateKey(date),opened=demoCalendarDay(now,day);opened.setHours(7,30);const openedAt=new Date(Math.min(opened.getTime(),now.getTime())).toISOString();
  const closed=demoCalendarDay(now,day);closed.setHours(19,0);
  const openingCash=50000,withdrawn=day>0&&day%7===0?10000:0,expected=openingCash+dailySales-withdrawn;
  const closedDay=day>0;
  registers.push([businessId,++sessionId,sessionDay,openedAt,openingCash,startSale,0,0,0,closedDay?closed.toISOString():null,closedDay?expected:null,closedDay?id:null,closedDay?0:null,closedDay?0:null,closedDay?0:null,closedDay?expected:null,closedDay?"":null]);
  if(withdrawn)cash.push([businessId,++cashId,sessionId,"out",withdrawn,"Sample cash withdrawal",closed.toISOString()]);
  if(day%14===0)expenses.push([businessId,++expenseId,sessionDay,day%28===0?"Utilities":"Supplies","Sample operating expense",20000+random(8)*5000,new Date(Math.min(closed.getTime(),now.getTime())).toISOString()]);
  // Bounded batches preserve movement order, keep memory bounded and yield between writes.
  if(sales.length>=100||day===0)await flush();
 }
 for(const row of rows)await db.runAsync("UPDATE universal_products SET stock_units=? WHERE business_id=? AND id=?",[row.stock_units,businessId,row.id]);
 // One reconciled sample shortage illustrates Activity without inventing purchase cost.
 const counted=rows.find(r=>r.stock_units>1&&!draftById.get(r.id)?.service);
 if(counted){const p=draftById.get(counted.id)!,delta=p.stockUnit==="piece"?1:Math.min(100,counted.stock_units);counted.stock_units-=delta;await db.runAsync("UPDATE universal_products SET stock_units=? WHERE business_id=? AND id=?",[counted.stock_units,businessId,counted.id]);await db.runAsync("INSERT INTO stock_movements(business_id,product_id,stock_unit,kind,delta,balance_after,reference,created_at) VALUES(?,?,?,?,?,?,?,?)",[businessId,counted.id,p.stockUnit,"adjustment",-delta,counted.stock_units,"STOCKTAKE-DEMO · Sample physical count",demoTimestamp(now)]);}
 const catalog=await readCanonicalCatalog(db,businessId);let held=0;
 for(const p of catalog){if(held>=2)break;if(p.service||p.ingredientOnly||!p.options.length)continue;try{const o=p.options[0],cart=appendCanonicalLine([],p,o.id,o.quantityScale);await holdOrder(db,businessId,checkoutLines(cart),canonicalTotal(cart));held++;}catch(e){if(!String(e).includes("Insufficient stock"))throw e;}}

}
