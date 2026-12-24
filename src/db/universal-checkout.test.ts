import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {migrateDatabase} from "./migrations";
import {createUniversalCheckout,type CheckoutDatabase,type CheckoutRequest} from "./universal-checkout";
import {auditLegacyPrecision,exactScaled} from "./legacy-precision";
async function fixture(){
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const db:CheckoutDatabase={async execAsync(sql){sqlite.exec(sql);},async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;},async runAsync(sql,params){return sqlite.prepare(sql).run(...params);}};
 await migrateDatabase(db,async()=>{});
 sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency) VALUES('b','Test','agrivet','PHP'); INSERT INTO universal_products(business_id,id,sku,name,category,stock_unit,stock_units,low_stock_units) VALUES('b',1,'A','Feed','Feed','gram',10000,1000); INSERT INTO selling_options VALUES('b',1,'kilo','Kilo','gram',1000,12500,1000)");
 return {sqlite,db};
}
const request:CheckoutRequest={businessId:"b",requestId:"request-1",tenderCentavos:30000,lines:[{productId:1,optionId:"kilo",inputUnits:1000,expectedPriceCentavos:12500,mode:"quantity"},{productId:1,optionId:"kilo",inputUnits:1000,expectedPriceCentavos:12500,mode:"quantity"}]};
test("checkout atomically records sale, snapshots, cumulative stock and retry",async()=>{
 const {sqlite,db}=await fixture();try{
 const checkout=createUniversalCheckout(db);const first=await checkout(request);const second=await checkout(request);
 assert.equal(first.totalCentavos,25000);sqlite.exec("UPDATE universal_products SET category='Changed'");assert.equal(sqlite.prepare("SELECT category_snapshot FROM universal_sale_items LIMIT 1").get()?.category_snapshot,"Feed");assert.equal(first.changeCentavos,5000);assert.equal(second.invoice,first.invoice);assert.equal(second.replayed,true);
 await assert.rejects(checkout({...request,lines:[request.lines[0]]}),/different or unverifiable order/);
 assert.equal(sqlite.prepare("SELECT stock_units FROM universal_products").get()?.stock_units,8000);
 assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM universal_sales").get()?.n,1);
 assert.deepEqual(sqlite.prepare("SELECT balance_after FROM stock_movements ORDER BY id").all().map(r=>r.balance_after),[9000,8000]);
 }finally{sqlite.close();}
});
test("oversell, stale price, and injected write failure leave stock and sales untouched",async()=>{
 const {sqlite,db}=await fixture();try{
 const checkout=createUniversalCheckout(db);
 await assert.rejects(checkout({...request,lines:[{...request.lines[0],inputUnits:11000}]}),/Insufficient stock/);
 await assert.rejects(checkout({...request,lines:[{...request.lines[0],expectedPriceCentavos:1}]}),/price changed/);
 sqlite.exec("CREATE TRIGGER fail_movement BEFORE INSERT ON stock_movements BEGIN SELECT RAISE(ABORT,'Injected failure'); END");
 await assert.rejects(checkout(request),/Injected failure/);
 assert.equal(sqlite.prepare("SELECT stock_units FROM universal_products").get()?.stock_units,10000);
 assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM universal_sales").get()?.n,0);
 assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM universal_sale_items").get()?.n,0);
 }finally{sqlite.close();}
});
test("precision audit reports incompatible legacy values without changing them",async()=>{
 const {sqlite,db}=await fixture();try{
 sqlite.exec("INSERT INTO products(business_id,sku,name,category,subcategory,price_per_kg,stock_qty) VALUES('b','P','Legacy','Feed','',12.3456,1.23456)");
 const issues=await auditLegacyPrecision(db);assert.ok(issues.some(i=>i.field==="price_per_kg"));assert.ok(issues.some(i=>i.field==="stock_qty"));
 assert.equal(sqlite.prepare("SELECT stock_qty FROM products").get()?.stock_qty,1.23456);
 assert.equal(exactScaled(19.95,100),1995);assert.throws(()=>exactScaled(1.23456,1000));
 }finally{sqlite.close();}
});

test("value selling requires explicit product eligibility",async()=>{const {sqlite,db}=await fixture();try{const checkout=createUniversalCheckout(db);const value={...request,lines:[{...request.lines[0],mode:"value" as const,inputUnits:10000}]};await assert.rejects(checkout(value),/disabled/);sqlite.exec("UPDATE universal_products SET allow_value_sale=1");const receipt=await checkout(value);assert.equal(receipt.totalCentavos,10000);assert.equal(sqlite.prepare("SELECT stock_units FROM universal_products").get()?.stock_units,9200);}finally{sqlite.close();}});

test("AgriVet checkout preserves legacy half-cent rounding",async()=>{const {sqlite,db}=await fixture();try{
 sqlite.exec("UPDATE selling_options SET price_centavos=1005 WHERE id='kilo'");
 const result=await createUniversalCheckout(db)({...request,lines:[{...request.lines[0],inputUnits:500,expectedPriceCentavos:1005}]});
 assert.equal(result.totalCentavos,Math.round(Number((0.5*10.05).toFixed(2))*100));
 assert.equal(sqlite.prepare("SELECT stock_units FROM universal_products").get()?.stock_units,9500);
 }finally{sqlite.close();}});
