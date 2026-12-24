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
