import {assertNoPending} from "./recovery-core";
import type { SQLiteDatabase } from "expo-sqlite";
import type { NewProduct } from "../templates/agrivet-product";
import { validateAgriVetProduct } from "../templates/agrivet-product";
import { getDb } from "./database";
import { assertActiveBusiness } from "./business-scope";
import { serializeWrite } from "./write-queue";

/** Caller owns the transaction. Never updates or replaces a product. */
export async function insertCatalog(db:SQLiteDatabase,businessId:string,products:readonly NewProduct[]) {
  for(const p of products){
    validateAgriVetProduct(p);
    const duplicate=await db.getFirstAsync<{id:number}>("SELECT id FROM products WHERE business_id=? AND (sku=? COLLATE NOCASE OR name=? COLLATE NOCASE)",[businessId,p.sku.trim(),p.name.trim()]);
    if(duplicate)throw Error("Product already exists: "+p.name);
    await db.runAsync("INSERT OR IGNORE INTO business_categories(business_id,name) VALUES(?,?)",[businessId,p.category.trim()]);
    const category=await db.getFirstAsync<{name:string}>("SELECT name FROM business_categories WHERE business_id=? AND name=? COLLATE NOCASE",[businessId,p.category.trim()]);
    if(!category)throw Error("Category unavailable.");
    const result=await db.runAsync("INSERT INTO products(business_id,sku,name,category,subcategory,price_per_kg,sack_kg,sack_price,allow_peso_sale,stock_qty,low_stock_threshold,image_uri,batch_number,expiry_date) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",[businessId,p.sku.trim(),p.name.trim(),category.name,p.subcategory.trim(),p.price_per_kg,p.sack_kg,p.sack_price,p.allow_peso_sale,p.stock_qty,p.low_stock_threshold,p.image_uri,p.batch_number,p.expiry_date]);
    await db.runAsync("INSERT INTO audit_logs(business_id,action_type,product_id,product_name,new_value,details) VALUES(?,?,?,?,?,?)",[businessId,"PRODUCT_CREATE",result.lastInsertRowId,p.name.trim(),String(p.stock_qty)+" kg","Bulk catalog import"]);
  }
}
export async function importNewCatalog(businessId:string,products:readonly NewProduct[]){
  const db=await getDb();await assertActiveBusiness(db,businessId);
  await serializeWrite(()=>db.withTransactionAsync(async()=>{await assertNoPending(db);await insertCatalog(db,businessId,products);}));
  return products.length;
}
