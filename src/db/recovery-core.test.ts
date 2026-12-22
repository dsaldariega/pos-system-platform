import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {migrateDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import {createCanonicalSession} from "./canonical-session";
import {snapshotBackup,replaceBusinessRecords,deleteBusinessRecords} from "./recovery-core";
async function fixture(){
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const db:CheckoutDatabase={async execAsync(sql){sqlite.exec(sql);},async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;},async runAsync(sql,params){return sqlite.prepare(sql).run(...params);}};
 await migrateDatabase(db,async()=>{});return {sqlite,db};
}
test("universal backup preserves engine, stock, receipt, and supports empty recovery",async()=>{
 const a=await fixture(),b=await fixture();try{
 a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','agrivet','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
 const s=createCanonicalSession(a.db,"b");
 const id=await s.inventory.create("b",{sku:"W",name:"Water",category:"Grocery",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:10,lowStock:2,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1}]});
 const p={requestId:"order",tenderCentavos:2000,lines:[{productId:id,optionId:"piece",inputUnits:1,expectedPriceCentavos:1500,mode:"quantity" as const}]};
 await s.prepare(p);await assert.rejects(snapshotBackup(a.db,async()=>""),/unconfirmed/);
 await s.checkout(p);await s.resolve(p.requestId);
 const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,6);
 await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
 const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.catalog())[0].stockQuantity,9);assert.equal((await restored.checkout(p)).replayed,true);
 await b.db.execAsync("BEGIN IMMEDIATE");await deleteBusinessRecords(b.db,"b");await b.db.execAsync("COMMIT");
 assert.equal(b.sqlite.prepare("SELECT COUNT(*) n FROM business_profiles").get()?.n,0);
 }finally{a.sqlite.close();b.sqlite.close();}
});
