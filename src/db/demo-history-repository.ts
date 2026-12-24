import type {SQLiteDatabase} from "expo-sqlite";
import type {NewProduct} from "../templates/agrivet-product";
import {generateDemoHistory,DEMO_DAYS} from "../templates/demo-history";
/** Only called within the fresh sample-business creation transaction. */
export async function insertDemoHistory(db:SQLiteDatabase,businessId:string,products:readonly NewProduct[]){
 if(!businessId.startsWith("demo-"))throw Error("Sample history requires a sample business.");
 const profiles=await db.getAllAsync<{id:string;name:string;template_id:string}>("SELECT id,name,template_id FROM business_profiles");
 if(profiles.length!==1||profiles[0].id!==businessId||!profiles[0].name.startsWith("DEMO")||profiles[0].template_id!=="agrivet")throw Error("Sample business required.");
 if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM sales WHERE business_id=?",[businessId]))?.n)throw Error("Sample history already exists.");
 const rows=await db.getAllAsync<{id:number;sku:string}>("SELECT id,sku FROM products WHERE business_id=?",[businessId]);
 const ids=new Map(rows.map(p=>[p.sku,p.id]));
 if(rows.length!==products.length||products.some(p=>!ids.has(p.sku)))throw Error("Sample catalog mismatch.");
 const now=new Date(),start=new Date(now.getTime()-(DEMO_DAYS-1)*86400000).toISOString().slice(0,19).replace("T"," ");
 await db.runAsync("UPDATE products SET created_at=?,updated_at=? WHERE business_id=?",[start,start,businessId]);
 await db.runAsync("UPDATE audit_logs SET timestamp=? WHERE business_id=?",[start,businessId]);
 const sales=generateDemoHistory(products,now);
 for(const sale of sales){
  const result=await db.runAsync("INSERT INTO sales(business_id,invoice_no,subtotal,total_amount,amount_tendered,change_amount,created_at) VALUES(?,?,?,?,?,?,?)",[businessId,sale.invoice,sale.total,sale.total,sale.tender,sale.change,sale.date]);
  for(const l of sale.lines){
   const p=products[l.index],id=ids.get(p.sku)!;
   if(l.restock)await db.runAsync("INSERT INTO audit_logs(business_id,timestamp,action_type,product_id,product_name,old_value,new_value,delta_display,details) VALUES(?,?,?,?,?,?,?,?,?)",[businessId,sale.date,"STOCK_ADJUST",id,p.name,(l.before-l.restock).toFixed(3)+" kg",l.before.toFixed(3)+" kg","+"+l.restock.toFixed(3)+" kg","Sample stock delivery"]);
   await db.runAsync("INSERT INTO sale_items(business_id,sale_id,product_id,product_name,category,sale_mode,quantity_kg,unit_price,line_total) VALUES(?,?,?,?,?,?,?,?,?)",[businessId,result.lastInsertRowId,id,p.name,p.category,l.mode,l.quantityKg,l.unitPrice,l.lineTotal]);
   await db.runAsync("UPDATE products SET stock_qty=?,updated_at=? WHERE business_id=? AND id=?",[l.after,sale.date,businessId,id]);
   await db.runAsync("INSERT INTO audit_logs(business_id,timestamp,action_type,product_id,product_name,reference_no,old_value,new_value,delta_display,details) VALUES(?,?,?,?,?,?,?,?,?,?)",[businessId,sale.date,"SALE",id,p.name,sale.invoice,l.before.toFixed(3)+" kg",l.after.toFixed(3)+" kg","-"+l.quantityKg.toFixed(3)+" kg","Sample "+l.mode+" sale"]);
  }
 }
}
