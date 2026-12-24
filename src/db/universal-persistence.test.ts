import {activateAgriVetCutover} from "./agrivet-cutover";
import {inspectAgriVetCutover,stageAgriVetCutover} from "./agrivet-cutover";
import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {migrateDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import {createUniversalPersistence,readUniversalTables} from "./universal-persistence";
async function fixture(){
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const db:CheckoutDatabase={async execAsync(sql){sqlite.exec(sql);},async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;},async runAsync(sql,params){return sqlite.prepare(sql).run(...params);}};
 await migrateDatabase(db,async()=>{});
 sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency) VALUES('b','Store','agrivet','PHP'); INSERT INTO products(business_id,sku,name,category,subcategory,price_per_kg,sack_kg,sack_price,stock_qty) VALUES('b','A','Feed','Feed','',130,20,2400,12.5)");
 return {sqlite,db};
}
test("staged conversion persists exact inventory once without rewriting legacy",async()=>{
 const {sqlite,db}=await fixture();try{
 const store=createUniversalPersistence(db);const t=await store.stageLegacyCatalog("b","2026-12-23");
 assert.equal(t.universal_products[0].stock_units,12500);assert.equal(t.stock_movements.length,1);
 assert.equal(sqlite.prepare("SELECT stock_qty FROM products").get()?.stock_qty,12.5);
 await assert.rejects(store.stageLegacyCatalog("b","2026-12-23"),/already exist/);
 }finally{sqlite.close();}
});
test("failed conversion rolls back every canonical row",async()=>{
 const {sqlite,db}=await fixture();try{
 sqlite.exec("CREATE TRIGGER reject_movement BEFORE INSERT ON stock_movements BEGIN SELECT RAISE(ABORT,'Injected failure'); END");
 await assert.rejects(createUniversalPersistence(db).stageLegacyCatalog("b","2026-12-23"),/Injected failure/);
 assert.equal((await readUniversalTables(db,"b")).universal_products.length,0);
 assert.equal(sqlite.prepare("SELECT stock_qty FROM products").get()?.stock_qty,12.5);
 }finally{sqlite.close();}
});
test("canonical backup replacement is scoped and atomic on a staging connection",async()=>{
 const {sqlite,db}=await fixture();try{
 const store=createUniversalPersistence(db);const original=await store.stageLegacyCatalog("b","2026-12-23");
 const replacement=JSON.parse(JSON.stringify(original));replacement.universal_products[0].name="Updated";
 await store.replaceUniversalBackup("b",replacement);
 assert.equal((await readUniversalTables(db,"b")).universal_products[0].name,"Updated");
 sqlite.exec("CREATE TRIGGER reject_movement BEFORE INSERT ON stock_movements BEGIN SELECT RAISE(ABORT,'Injected failure'); END");
 await assert.rejects(store.replaceUniversalBackup("b",original),/Injected failure/);
 assert.equal((await readUniversalTables(db,"b")).universal_products[0].name,"Updated");
 }finally{sqlite.close();}
});

test("AgriVet rehearsal reconciles inventory and leaves original engine and rows unchanged",async()=>{
 const {sqlite,db}=await fixture();try{
 let snapshots=0;const before=await inspectAgriVetCutover(db,"b");assert.equal(before.blockers.length,0);assert.equal(before.stockGrams,12500);
 await stageAgriVetCutover(db,"b",async()=>{snapshots++;});assert.equal(snapshots,1);
 assert.equal(sqlite.prepare("SELECT operational_engine FROM business_profiles").get()?.operational_engine,"legacy");
 assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM universal_products").get()?.n,0);
 assert.equal(sqlite.prepare("SELECT stock_qty FROM products").get()?.stock_qty,12.5);
 }finally{sqlite.close();}
});
test("AgriVet rehearsal refuses incompatible precision or snapshot failure",async()=>{
 const {sqlite,db}=await fixture();try{
 await assert.rejects(stageAgriVetCutover(db,"b",async()=>{throw Error("Snapshot failed");}),/Snapshot failed/);
 sqlite.exec("UPDATE products SET stock_qty=12.34567");const p=await inspectAgriVetCutover(db,"b");assert.ok(p.blockers.some(v=>v.includes("stock_qty")));
 await assert.rejects(stageAgriVetCutover(db,"b",async()=>{}),/stock_qty/);
 assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM universal_products").get()?.n,0);
 }finally{sqlite.close();}
});

test("explicit cutover commits exact stock and protects historical writes",async()=>{
 const {sqlite,db}=await fixture();try{
 await assert.rejects(async()=>activateAgriVetCutover(db,"b",async()=>{},"WRONG"),/UPGRADE POS/);
 await activateAgriVetCutover(db,"b",async()=>{},"UPGRADE POS");
 assert.equal(sqlite.prepare("SELECT operational_engine FROM business_profiles").get()?.operational_engine,"universal");
 assert.equal(sqlite.prepare("SELECT stock_units FROM universal_products").get()?.stock_units,12500);
 assert.throws(()=>sqlite.exec("UPDATE products SET stock_qty=0"),/read-only/);
 await assert.rejects(activateAgriVetCutover(db,"b",async()=>{},"UPGRADE POS"),/legacy/);
 }finally{sqlite.close();}
});
