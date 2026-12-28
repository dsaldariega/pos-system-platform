import {appendCanonicalLine,checkoutLines,canonicalTotal} from "../features/pos/canonical-cart";
import {assertNoPending} from "./recovery-core";
import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {migrateDatabase} from "./migrations";
import {createCanonicalSession} from "./canonical-session";
import type {CheckoutDatabase} from "./universal-checkout";
test("durable checkout survives session recreation and prevents duplicate sale",async()=>{
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const db:CheckoutDatabase={async execAsync(sql){sqlite.exec(sql);},async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;},async runAsync(sql,params){return sqlite.prepare(sql).run(...params);}};
 try{
 await migrateDatabase(db,async()=>{});sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal')");
 const s=createCanonicalSession(db,"b");
 const id=await s.inventory.create("b",{sku:"W",name:"Water",category:"Grocery",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:10,lowStock:2,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1}]});
 const p={requestId:"test-order",tenderCentavos:2000,lines:[{productId:id,optionId:"piece",inputUnits:1,expectedPriceCentavos:1500,mode:"quantity" as const}]};
 await s.prepare(p);const reopened=createCanonicalSession(db,"b");assert.deepEqual(await reopened.pending(),p);
 await assert.rejects(reopened.prepare({...p,requestId:"other"}),/existing checkout/);
 const receipt=await reopened.checkout(p);
 const afterCrash=createCanonicalSession(db,"b");assert.equal((await afterCrash.checkout(p)).invoice,receipt.invoice);
 await assert.rejects(afterCrash.resolve(p.requestId,true),/already saved/);
 await afterCrash.resolve(p.requestId);assert.equal(await afterCrash.pending(),null);assert.equal((await afterCrash.catalog())[0].stockQuantity,9);
 await assert.rejects(afterCrash.resolve(p.requestId,true),/already saved/);
 await assert.rejects(afterCrash.resolve("never-saved"),/not confirmed/);
 const unsaved={...p,requestId:"cancelled"};await afterCrash.prepare(unsaved);await afterCrash.resolve(unsaved.requestId,true);assert.equal(await afterCrash.pending(),null);assert.equal((await afterCrash.catalog())[0].stockQuantity,9);
 }finally{sqlite.close();}
});

test("held carts survive restart without reserving stock; failed resume preserves the draft",async()=>{
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const db:CheckoutDatabase={async execAsync(sql){sqlite.exec(sql);},async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;},async runAsync(sql,params){return sqlite.prepare(sql).run(...params);}};
 try{
 await migrateDatabase(db,async()=>{});sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal')");
 const s=createCanonicalSession(db,"b");
 const id=await s.inventory.create("b",{sku:"W",name:"Water",category:"Grocery",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:10,lowStock:2,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1}]});
 const product=(await s.catalog())[0],cart=appendCanonicalLine([],product,"piece",2);
 await s.hold(checkoutLines(cart),canonicalTotal(cart));
 const reopened=createCanonicalSession(db,"b");
 const [held]=await reopened.heldOrders();
 assert.equal(held.totalCentavos,3000);
 assert.equal((await reopened.catalog())[0].stockQuantity,10);
 assert.equal((await reopened.sales()).length,0);
 assert.deepEqual(await createCanonicalSession(db,"other").heldOrders(),[]);
 await assert.rejects(createCanonicalSession(db,"other").discardHeld(held.id),/unavailable/);
 await assertNoPending(db);
 const pending={requestId:"unrelated",tenderCentavos:1500,lines:checkoutLines(appendCanonicalLine([],product,"piece",1))};
 await reopened.prepare(pending);
 await assert.rejects(reopened.resumeHeld(held.id),/pending checkout/);
 await assert.rejects(reopened.hold(checkoutLines(cart),3000),/pending checkout/);
 await reopened.resolve(pending.requestId,true);
 sqlite.prepare("UPDATE selling_options SET price_centavos=1600 WHERE business_id=? AND product_id=?").run("b",id);
 await assert.rejects(reopened.resumeHeld(held.id),/price or configuration changed/);
 assert.equal((await reopened.heldOrders()).length,1);
 sqlite.prepare("UPDATE selling_options SET price_centavos=1500 WHERE business_id=? AND product_id=?").run("b",id);
 const restored=await reopened.resumeHeld(held.id);
 assert.deepEqual(checkoutLines(restored.cart),checkoutLines(cart));
 assert.equal((await reopened.heldOrders()).length,1);
 assert.equal((await createCanonicalSession(db,"b").heldOrders()).length,1);
 const request={requestId:"resumed",tenderCentavos:3000,lines:checkoutLines(restored.cart),heldOrderId:held.id};
 await reopened.prepare(request);await reopened.checkout(request);await reopened.resolve(request.requestId);
 assert.equal((await reopened.catalog())[0].stockQuantity,8);
 assert.equal((await reopened.sales()).length,1);
 assert.equal((await reopened.heldOrders()).length,0);
 await assert.rejects(reopened.resumeHeld(held.id),/unavailable/);
 const next=appendCanonicalLine([],(await reopened.catalog())[0],"piece",1);
 await reopened.hold(checkoutLines(next),1500);
 await reopened.discardHeld((await reopened.heldOrders())[0].id);
 assert.equal((await reopened.heldOrders()).length,0);
 await assertNoPending(db);
 }finally{sqlite.close();}
});
test("schema 35 upgrades held order storage without dropping existing records",async()=>{
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const db:CheckoutDatabase={async execAsync(sql){sqlite.exec(sql);},async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;},async runAsync(sql,params){return sqlite.prepare(sql).run(...params);}};
 try{
 await migrateDatabase(db,async()=>{});sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal'); DROP TABLE held_orders; PRAGMA user_version=35;");
 let snapshots=0;await migrateDatabase(db,async()=>{snapshots++;});
 assert.equal(snapshots,1);assert.equal(sqlite.prepare("PRAGMA user_version").get()?.user_version,36);
 assert.equal(sqlite.prepare("SELECT name FROM business_profiles WHERE id='b'").get()?.name,"Store");
 assert.deepEqual(await createCanonicalSession(db,"b").heldOrders(),[]);
 }finally{sqlite.close();}
});
