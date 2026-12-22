import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {migrateDatabase} from "./migrations";
import {createCanonicalInventory,type CatalogDraft} from "./canonical-inventory";
import type {CheckoutDatabase} from "./universal-checkout";
import {readUniversalTables} from "./universal-persistence";
import {parseScaledInput} from "../features/pos/quantity-input";
test("canonical inventory creates opening movements, adjusts stock and preserves archived history",async()=>{
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const db:CheckoutDatabase={async execAsync(sql){sqlite.exec(sql);},async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;},async runAsync(sql,params){return sqlite.prepare(sql).run(...params);}};
 try{
 await migrateDatabase(db,async()=>{});sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency) VALUES('b','Store','agrivet','PHP')");
 const writer=createCanonicalInventory(db);
 const draft:CatalogDraft={sku:"W",name:"Water",category:"Beverages",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:10,lowStock:2,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1}]};
 await assert.rejects(writer.create("b",draft),/not active/);sqlite.exec("UPDATE business_profiles SET operational_engine='universal'");
 const id=await writer.create("b",draft);
 await assert.rejects(writer.adjust("b",id,"damage",-11,"damage"),/Insufficient/);
 assert.equal(await writer.adjust("b",id,"restock",5,"delivery"),15);
 await assert.rejects(writer.archive("b",id),/remaining stock/);
 assert.equal(await writer.adjust("b",id,"adjustment",-15,"recount"),0);
 await writer.archive("b",id);const t=await readUniversalTables(db,"b");
 assert.equal(t.universal_products[0].archived,1);assert.equal(t.stock_movements.length,3);
 }finally{sqlite.close();}
});
test("quantity input retains exact units and rejects fractional pieces",()=>{assert.equal(parseScaledInput("1.25",1000),1250);assert.equal(parseScaledInput("19.95",100),1995);assert.throws(()=>parseScaledInput("1.5",1));assert.throws(()=>parseScaledInput("0",1));});
