import {isPieceTemplate} from "../templates/types";
import type {SQLiteDatabase} from "expo-sqlite";
import type {RetailProductInput} from "../templates/retail-product";
import {DEMO_DAYS} from "../templates/demo-history";
/** Fresh sample setup only; caller owns the transaction. No real data is modified. */
export async function insertDemoRetailHistory(db:SQLiteDatabase,businessId:string,products:readonly RetailProductInput[]){
 const profiles=await db.getAllAsync<{id:string;name:string;template_id:string}>("SELECT id,name,template_id FROM business_profiles");
 if(!businessId.startsWith("demo-")||profiles.length!==1||profiles[0].id!==businessId||!profiles[0].name.startsWith("DEMO")||!isPieceTemplate(profiles[0].template_id))throw Error("Sample Retail business required.");
 if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM universal_sales WHERE business_id=?",[businessId]))?.n)throw Error("Sample history already exists.");
 const rows=await db.getAllAsync<{id:number;sku:string;stock_units:number}>("SELECT id,sku,stock_units FROM universal_products WHERE business_id=?",[businessId]);
 const bySku=new Map(rows.map(p=>[p.sku,p]));if(!products.length||rows.length!==products.length||products.some(p=>!bySku.has(p.sku)))throw Error("Sample catalog mismatch.");
 const now=new Date(),start=new Date(now.getTime()-(DEMO_DAYS-1)*86400000);start.setHours(0,0,0,0);
 const stamp=(d:Date)=>d.toISOString().slice(0,19).replace("T"," ");
 await db.runAsync("UPDATE stock_movements SET created_at=? WHERE business_id=?",[stamp(start),businessId]);
 await db.runAsync("UPDATE catalog_activity SET created_at=? WHERE business_id=? AND reference='Business setup'",[stamp(start),businessId]);
 let seed=20261224,id=0;const random=(n:number)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 for(let day=DEMO_DAYS-1;day>=0;day--){
  const date=new Date(now.getTime()-day*86400000),count=3+random(5);
  for(let j=0;j<count;j++){
   date.setHours(8+j,random(60),0,0);if(date>now)continue;
   const time=stamp(date),invoice="DEMO-R-"+String(++id).padStart(6,"0"),requestId="sample-retail-"+id;
   const used=new Set<string>(),lines:{p:RetailProductInput;row:typeof rows[number];qty:number}[]=[];
   const n=1+random(3);for(let k=0;k<n;k++){const p=products[random(products.length)];if(used.has(p.sku))continue;used.add(p.sku);lines.push({p,row:bySku.get(p.sku)!,qty:1+random(5)});}
   const total=lines.reduce((a,l)=>a+l.qty*l.p.unitPriceCentavos,0),tender=Math.ceil(total/5000)*5000;
   const payload=JSON.stringify([tender,lines.map(l=>[l.row.id,"piece",l.qty,l.p.unitPriceCentavos,"quantity",1,1])]);
   await db.runAsync("INSERT INTO universal_sales(business_id,id,request_id,invoice_no,total_centavos,tender_centavos,change_centavos,created_at,request_payload) VALUES(?,?,?,?,?,?,?,?,?)",[businessId,id,requestId,invoice,total,tender,tender-total,time,payload]);
   for(const [i,l] of lines.entries()){
    const {p,row,qty}=l;if(row.stock_units<qty){const restock=40+random(5)*10;row.stock_units+=restock;await db.runAsync("INSERT INTO stock_movements(business_id,product_id,stock_unit,kind,delta,balance_after,reference,created_at) VALUES(?,?,'piece','restock',?,?,?,?)",[businessId,row.id,restock,row.stock_units,"Sample delivery",time]);}
    row.stock_units-=qty;
    await db.runAsync("INSERT INTO universal_sale_items(business_id,sale_id,line_no,product_id,product_name,option_label,stock_unit,stock_units,price_centavos,line_total_centavos,category_snapshot) VALUES(?,?,?,?,?,'Piece','piece',?,?,?,?)",[businessId,id,i+1,row.id,p.name,qty,p.unitPriceCentavos,qty*p.unitPriceCentavos,p.category]);
    await db.runAsync("INSERT INTO stock_movements(business_id,product_id,stock_unit,kind,delta,balance_after,reference,created_at) VALUES(?,?,'piece','sale',?,?,?,?)",[businessId,row.id,-qty,row.stock_units,invoice,time]);
   }
  }
 }
 for(const row of rows)await db.runAsync("UPDATE universal_products SET stock_units=? WHERE business_id=? AND id=?",[row.stock_units,businessId,row.id]);
}
