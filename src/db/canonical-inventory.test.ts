import {parseStockCount,compareSerialCount,stockRevision} from "./stocktaking";
import {parseCanonicalAgriVetCsv,agrivetInventoryRows} from "../templates/canonical-agrivet-csv";
import {readCanonicalReports} from "./canonical-reports";
import {buildAgriVetOptions} from "../templates/agrivet-options";
import {readCanonicalCatalog} from "./operational-catalog";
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
 await migrateDatabase(db,async()=>{});sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency) VALUES('b','Store','general-retail','PHP')");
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

test("AgriVet options retain independent sack pricing and require kilo for peso",()=>{const o=buildAgriVetOptions(13000,25000,300000,true);assert.equal(o[1].stockPerOption,25000);assert.equal(o[1].priceCentavos,300000);assert.throws(()=>buildAgriVetOptions(0,25000,300000,true));assert.equal(buildAgriVetOptions(13000,0,0,false).length,1);});
test("AgriVet editor metadata persists without rewriting stock",async()=>{
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const db:CheckoutDatabase={async execAsync(sql){sqlite.exec(sql);},async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;},async runAsync(sql,params){return sqlite.prepare(sql).run(...params);}};
 try{await migrateDatabase(db,async()=>{});sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','agrivet','PHP','universal')");
 const writer=createCanonicalInventory(db);const draft:CatalogDraft={sku:"F",name:"Feed",category:"Feed",subcategory:"",imageUri:null,stockUnit:"gram",openingStock:12500,lowStock:2500,allowValueSale:true,options:buildAgriVetOptions(13000,25000,300000,true),batchNumber:"B1",expiryDate:"2027-02-28"};
 const id=await writer.create("b",draft);await writer.edit("b",id,{...draft,openingStock:0,batchNumber:"B2"});const [p]=await readCanonicalCatalog(db,"b");assert.equal(p.stockQuantity,12500);assert.equal(p.batchNumber,"B2");assert.equal(p.expiryDate,"2027-02-28");// Draft validation occurs synchronously before the write queue is entered.
 assert.throws(()=>writer.create("b",{...draft,sku:"INVALID-DATE",expiryDate:"2027-02-30"}),/Expiry must be a valid YYYY-MM-DD date/);
 assert.equal((await readCanonicalCatalog(db,"b")).length,1);
 assert.equal((await readCanonicalCatalog(db,"b"))[0].stockQuantity,12500);
 }finally{sqlite.close();}
});

test("AgriVet CSV requires explicit updates and exact gram/centavo precision",()=>{
 const header="sku,name,category,subcategory,price_per_kg,sack_kg,sack_price,stock_qty,low_stock_threshold,allow_peso_sale,batch_number,expiry_date";
 const row="A,Feed,Feeds,,130,25,3000,12.5,2,1,B1,2027-02-28";
 const [p]=parseCanonicalAgriVetCsv(header+"\n"+row,"update");assert.equal(p.openingStock,12500);assert.equal(p.options[1].stockPerOption,25000);
 assert.throws(()=>parseCanonicalAgriVetCsv(header+"\n"+row.replace("12.5","12.34567"),"update"));
 assert.throws(()=>parseCanonicalAgriVetCsv(header+"\n"+row.replace("12.5",""),"update"));
});
test("AgriVet bulk import rolls back unknown SKU, reconciles stock and retains legacy activity",async()=>{
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const db:CheckoutDatabase={async execAsync(sql){sqlite.exec(sql);},async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;},async runAsync(sql,params){return sqlite.prepare(sql).run(...params);}};
 try{await migrateDatabase(db,async()=>{});sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency) VALUES('b','Store','agrivet','PHP'); INSERT INTO audit_logs(business_id,action_type,product_name,details,delta_display) VALUES('b','EDIT','Feed','Historical edit','old'); UPDATE business_profiles SET operational_engine='universal'");
 const writer=createCanonicalInventory(db),draft:CatalogDraft={sku:"A",name:"Feed",category:"Feed",subcategory:"",imageUri:null,stockUnit:"gram",openingStock:12500,lowStock:2500,allowValueSale:true,options:buildAgriVetOptions(13000,25000,300000,true),batchNumber:"B1",expiryDate:"2027-02-28"};
 await writer.importAgriVet("b",[draft],"add");
 await assert.rejects(writer.importAgriVet("b",[{...draft,openingStock:1000},{...draft,sku:"UNKNOWN"}],"update"),/not found/);
 assert.equal((await readCanonicalCatalog(db,"b"))[0].stockQuantity,12500);
 await writer.importAgriVet("b",[{...draft,openingStock:15000}],"update");
 const products=await readCanonicalCatalog(db,"b");assert.equal(products[0].stockQuantity,15000);assert.equal(agrivetInventoryRows(products)[1][7],"15");
 const report=await readCanonicalReports(db,"b");assert.ok(report.activity.some(a=>a.source==="legacy"&&a.details.includes("Historical edit")));assert.ok(report.activity.some(a=>a.source==="universal"&&a.change==="+2.5 kg"));
 }finally{sqlite.close();}
});

test("catalog events retain before/after prices and metadata, skip no-ops, and roll back with failed import",async()=>{
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const db:CheckoutDatabase={async execAsync(sql){sqlite.exec(sql);},async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;},async runAsync(sql,params){return sqlite.prepare(sql).run(...params);}};
 try{
  await migrateDatabase(db,async()=>{});sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','milk-tea-coffee','PHP','universal')");
  const writer=createCanonicalInventory(db),draft:CatalogDraft={sku:"001",name:"Latte",category:"Coffee",subcategory:"Large",imageUri:null,stockUnit:"piece",openingStock:10,lowStock:2,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:10000,quantityScale:1}]};
  const id=await writer.create("b",draft);await writer.edit("b",id,draft);
  await writer.edit("b",id,{...draft,name:"Spanish Latte",options:[{...draft.options[0],priceCentavos:12500}]});
  const rows=sqlite.prepare("SELECT kind,product_name,old_value,new_value FROM catalog_activity ORDER BY id").all();
  assert.deepEqual(rows.map(v=>v.kind),["PRODUCT_CREATE","PRODUCT_EDIT","PRICE_UPDATE"]);
  assert.equal(rows[0].product_name,"Latte");assert.match(String(rows[1].old_value),/Latte/);assert.match(String(rows[2].old_value),/100.00/);assert.match(String(rows[2].new_value),/125.00/);
  const input={sku:"001",name:"Changed",category:"Coffee",subcategory:"",imageUri:null,stockPieces:4,lowStockPieces:2,unitPriceCentavos:13000};
  await assert.rejects(writer.importRetail("b",[input,{...input,sku:"missing"}],"update"),/not found/);
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM catalog_activity").get()?.n,3);
  assert.equal((await readCanonicalCatalog(db,"b"))[0].stockQuantity,10);
  await writer.importRetail("b",[input],"update");assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM catalog_activity").get()?.n,5);
  await writer.adjust("b",id,"adjustment",-4,"count");await writer.archive("b",id);
  assert.equal(sqlite.prepare("SELECT kind FROM catalog_activity ORDER BY id DESC LIMIT 1").get()?.kind,"PRODUCT_ARCHIVE");
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM stock_movements").get()?.n,3);
 }finally{sqlite.close();}
});

test("stocktake is atomic, scoped, auditable and rejects stale snapshots",async()=>{
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const db:CheckoutDatabase={async execAsync(sql){sqlite.exec(sql);},async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;},async runAsync(sql,params){return sqlite.prepare(sql).run(...params);}};
 try{
 await migrateDatabase(db,async()=>{});sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal')");
 const writer=createCanonicalInventory(db);
 const draft:CatalogDraft={sku:"W",name:"Water",category:"Beverages",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:10,lowStock:2,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1}]};
 const a=await writer.create("b",draft),b=await writer.create("b",{...draft,sku:"X"});
 const first={productId:a,unit:"piece" as const,expected:10,counted:0},second={productId:b,unit:"piece" as const,expected:10,counted:12};
 const revision=await stockRevision(db,"b");
 await assert.rejects(writer.reconcileStock("b",revision,[first,{...second,expected:9}],"Count"),/Stock changed/);
 assert.equal((await readCanonicalCatalog(db,"b")).reduce((n,p)=>n+p.stockQuantity,0),20);
 await assert.rejects(writer.reconcileStock("b",revision,[first,first],"Count"),/duplicate/);
 await assert.rejects(writer.reconcileStock("b",revision,[first],""),/reason/);
 const result=await writer.reconcileStock("b",revision,[first,second],"Monthly count");
 assert.equal(result.changed,2);
 const t=await readUniversalTables(db,"b");
 assert.equal(t.universal_products.find(p=>p.id===a)?.stock_units,0);
 assert.equal(t.universal_products.find(p=>p.id===b)?.stock_units,12);
 assert.equal(t.stock_movements.filter(m=>String(m.reference).startsWith(result.reference)).length,2);
 assert.equal(t.universal_sales.length,0);
 await assert.rejects(writer.reconcileStock("b",revision,[first],"Retry"),/Inventory changed/);
 }finally{sqlite.close();}
});
test("stocktake parses zero and measured quantities; serial verification checks identity",()=>{
 assert.equal(parseStockCount("0",1),0);assert.equal(parseStockCount("0.000",1000),0);assert.equal(parseStockCount("1.125",1000),1125);
 assert.throws(()=>parseStockCount("0.0",1));assert.throws(()=>parseStockCount("1.1",1));assert.throws(()=>parseStockCount("",1));
 assert.deepEqual(compareSerialCount(["A","B"],"a,c"),{missing:["B"],unexpected:["C"]});
 assert.throws(()=>compareSerialCount(["A"],"a,A"),/Duplicate/);
});
