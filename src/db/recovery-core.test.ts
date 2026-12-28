import {summarizeRegisters} from "./register-core";
import {replayCostPool,allocateCost} from "./profit-core";
import {localDateKey as profitTestDay} from "../features/pos/report-period";
import {readReceiptAutoSave,writeReceiptAutoSave,readReceiptDocument,receiptCashTotals} from "./receipt-core";
import {receiptHtml,receiptLogoData} from "../features/receipts/receipt-html";
import {demoSpecializedCatalog,SPECIALIZED_TEMPLATE_IDS} from "../templates/demo-specialized";
import {resolveBusinessCapabilities} from "../templates/business-features";
import {demoSpecialtyRetail} from "../templates/demo-specialty-retail";
import {findBarcodeProduct} from "../features/pos/barcode-lookup";
import {refundAmount} from "./sale-refunds";
import {recipeConfiguration} from "../domain/preparation";
import {appendCanonicalLine,checkoutLines,remainingCanonicalStock,createCartAvailability} from "../features/pos/canonical-cart";
import {quotePreparedModifiers} from "../domain/preparation";
import {measuredOption} from "../domain/selling";
import {sellableStock} from "./operational-catalog";
import {buildVariantCombinations} from "../templates/variant-drafts";
import {parseRetailCatalog,parseRetailUpdate} from "../templates/retail-csv";
import {salesPercentage} from "../features/pos/dashboard-metrics";
import {readHistoryDashboard,readSalesMetrics} from "./history-query";
import {normalizeBackupForUniversal} from "./upgrade-backup";
import {activateAgriVetCutover} from "./agrivet-cutover";
import {createUniversalBusinessRecords} from "./universal-business-setup";
import {agrivetSetupDraft,pieceSetupDraft} from "../templates/setup-catalog";
import {demoCatalog} from "../templates/demo-catalog";
import {demoRetailCatalog} from "../templates/demo-retail";
import {AVAILABLE_TEMPLATE_IDS} from "../templates/types";
import {buildAgriVetOptions} from "../templates/agrivet-options";
import {validateBackup} from "./backup-format";
import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {migrateDatabase,SCHEMA_VERSION} from "./migrations";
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
 a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
 const s=createCanonicalSession(a.db,"b");
 const id=await s.inventory.create("b",{sku:"W",name:"Water",category:"Grocery",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:10,lowStock:2,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1}]});
 const p={requestId:"order",tenderCentavos:2000,lines:[{productId:id,optionId:"piece",inputUnits:1,expectedPriceCentavos:1500,mode:"quantity" as const}]};
 await s.prepare(p);await assert.rejects(snapshotBackup(a.db,async()=>""),/unconfirmed/);
 await s.checkout(p);await s.resolve(p.requestId);
 const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,13);
 await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
 const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.catalog())[0].stockQuantity,9);assert.equal((await restored.checkout(p)).replayed,true);
 await b.db.execAsync("BEGIN IMMEDIATE");await deleteBusinessRecords(b.db,"b");await b.db.execAsync("COMMIT");
 assert.equal(b.sqlite.prepare("SELECT COUNT(*) n FROM business_profiles").get()?.n,0);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("AgriVet recovery preserves legacy history, canonical stock, options and images",async()=>{
 const a=await fixture(),b=await fixture();try{
 a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency) VALUES('b','Feed store','agrivet','PHP'); INSERT INTO business_settings VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}'); INSERT INTO products(id,business_id,sku,name,category,subcategory,price_per_kg,sack_kg,sack_price,stock_qty,image_uri) VALUES(1,'b','OLD','Legacy feed','Feeds','',130,25,3000,12.5,'file:///old.jpg'); INSERT INTO sales(id,business_id,invoice_no,subtotal,total_amount,amount_tendered,change_amount) VALUES(1,'b','OLD-1',130,130,150,20); INSERT INTO sale_items(business_id,sale_id,product_id,product_name,category,sale_mode,quantity_kg,unit_price,line_total) VALUES('b',1,1,'Legacy feed','Feeds','KILO',1,130,130); INSERT INTO audit_logs(business_id,action_type,product_name,details) VALUES('b','EDIT','Legacy feed','Historical activity'); UPDATE business_profiles SET operational_engine='universal'");
 const session=createCanonicalSession(a.db,"b");const id=await session.inventory.create("b",{sku:"NEW",name:"Feed",category:"Feeds",subcategory:"",imageUri:"file:///new.jpg",stockUnit:"gram",openingStock:25000,lowStock:1000,allowValueSale:true,options:buildAgriVetOptions(13000,25000,300000,true),batchNumber:"B1",expiryDate:"2027-02-28"});
 const request={requestId:"feed-sale",tenderCentavos:20000,lines:[{productId:id,optionId:"kilo",inputUnits:1000,expectedPriceCentavos:13000,mode:"quantity" as const}]};
 await session.checkout(request);const backup=await snapshotBackup(a.db,async()=>"YWJj");
 assert.equal(backup.tables.sales.length,1);assert.equal(backup.universal?.universal_sales.length,1);
 await b.db.execAsync("BEGIN IMMEDIATE");await assert.rejects(replaceBusinessRecords(b.db,backup,null,new Map()),/image mapping/);await b.db.execAsync("ROLLBACK");
 await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map([["file:///old.jpg","file:///restored-old.jpg"],["file:///new.jpg","file:///restored-new.jpg"]]));await b.db.execAsync("COMMIT");
 const restored=createCanonicalSession(b.db,"b"),[product]=await restored.catalog();assert.equal(product.stockQuantity,24000);assert.equal(product.batchNumber,"B1");assert.equal(product.imageUri,"file:///restored-new.jpg");assert.equal(product.options.find(o=>o.id==="sack")?.priceCentavos,300000);
 const report=await restored.reports();assert.equal(report.sales.length,2);assert.ok(report.activity.some(m=>m.source==="legacy"));assert.equal((await restored.checkout(request)).replayed,true);
 assert.equal(b.sqlite.prepare("SELECT image_uri FROM products").get()?.image_uri,"file:///restored-old.jpg");
 const incompatible=JSON.parse(JSON.stringify(backup));incompatible.universal.universal_products[0].stock_unit="piece";assert.throws(()=>validateBackup(incompatible));
 }finally{a.sqlite.close();b.sqlite.close();}
});
test("same-business restore rejects cross-engine replacement before deleting records",async()=>{
 const a=await fixture();try{
 a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency) VALUES('b','Store','agrivet','PHP'); INSERT INTO business_settings VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
 const legacy=await snapshotBackup(a.db,async()=>"");a.sqlite.exec("UPDATE business_profiles SET operational_engine='universal'");
 await a.db.execAsync("BEGIN IMMEDIATE");await assert.rejects(replaceBusinessRecords(a.db,legacy,"b",new Map()),/engine mismatch/);await a.db.execAsync("ROLLBACK");
 assert.equal(a.sqlite.prepare("SELECT operational_engine FROM business_profiles").get()?.operational_engine,"universal");
 }finally{a.sqlite.close();}
});

for(const template of ["general-retail","milk-tea-coffee","restaurant-quick-service"] as const){
 test(template+" parity: checkout, history, stock, backup, restore and option restrictions",async()=>{
  const a=await fixture(),b=await fixture();try{
   a.sqlite.prepare("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store',?,'PHP','universal')").run(template);
   a.sqlite.exec("INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
   const session=createCanonicalSession(a.db,"b");
   const draft={sku:"001234",name:"Sample item",category:"Menu",subcategory:"Large",imageUri:null,stockUnit:"piece" as const,openingStock:20,lowStock:3,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece" as const,stockPerOption:1,priceCentavos:12345,quantityScale:1}]};
   const id=await session.inventory.create("b",draft);
   const pack={id:"pack",label:"Pack",stockUnit:"piece" as const,stockPerOption:2,priceCentavos:20000,quantityScale:1};
   if(template==="general-retail")await session.inventory.edit("b",id,{...draft,options:[...draft.options,pack]});
   else {
     await assert.rejects(session.inventory.edit("b",id,{...draft,options:[...draft.options,pack]}),/Piece or pack selling is unavailable for this business/);
     assert.deepEqual((await session.catalog())[0].options.map(o=>o.id),["piece"]);
    }
   const p={requestId:"parity",tenderCentavos:30000,lines:[{productId:id,optionId:"piece",inputUnits:2,expectedPriceCentavos:12345,mode:"quantity" as const}]};
   await session.prepare(p);const receipt=await session.checkout(p);await session.resolve(p.requestId);
   assert.equal(receipt.totalCentavos,24690);assert.equal(receipt.changeCentavos,5310);
   const filter={search:"001234",from:"",to:"",kind:"All"};
   const history=await session.salesPage({...filter,search:"Sample item"},0,20);assert.equal(history.count,1);assert.equal(history.totalCentavos,24690);
   assert.equal((await session.activityPage({...filter,search:""},0,20)).count,template==="general-retail"?4:3);
   assert.equal((await session.catalog())[0].stockQuantity,18);
   const backup=await snapshotBackup(a.db,async()=> "");
   assert.equal(backup.catalogActivity?.length,template==="general-retail"?2:1);
   const bad=JSON.parse(JSON.stringify(backup));bad.catalogActivity[0].product_id=999;assert.throws(()=>validateBackup(bad),/relationship/);
   assert.equal(backup.schemaVersion,template==="general-retail"?13:27);
    assert.equal(backup.kitchenOrders?.length??0,template==="general-retail"?0:1);
    // Construct the historical schema-8 fixture without fields introduced in later formats.
    const old=JSON.parse(JSON.stringify(backup));old.schemaVersion=8;delete old.catalogActivity;delete old.kitchenOrders;assert.doesNotThrow(()=>validateBackup(old));
   await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
   const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.catalog())[0].stockQuantity,18);assert.equal((await restored.checkout(p)).replayed,true);
    assert.equal((await restored.kitchenQueue()).length,template==="general-retail"?0:1);
   assert.equal((await restored.salesPage({...filter,search:""},0,20)).count,1);
   assert.equal((await restored.activityPage({...filter,search:""},0,20)).count,template==="general-retail"?4:3);
   const event=await restored.activityPage({...filter,kind:"PRODUCT_CREATE"},0,20);assert.equal(event.count,1);assert.match(event.rows[0].balance,/001234/);
   await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,old,"b",new Map());await b.db.execAsync("COMMIT");
   assert.equal((await restored.activityPage({...filter,search:""},0,20)).count,2);assert.equal((await restored.catalog())[0].stockQuantity,18);assert.equal((await restored.salesPage({...filter,search:""},0,20)).count,1);
  }finally{a.sqlite.close();b.sqlite.close();}
 });
}

test("fresh setup uses one universal engine for every existing template",async()=>{
 for(const templateId of AVAILABLE_TEMPLATE_IDS){
  const a=await fixture();try{
   const id="new-"+templateId,products=templateId==="agrivet"?demoCatalog().slice(0,1).map(agrivetSetupDraft):demoRetailCatalog().slice(0,1).map(pieceSetupDraft);
   await a.db.execAsync("BEGIN IMMEDIATE");
   await createUniversalBusinessRecords(a.db,{profile:{id,name:"New business",templateId,currency:"PHP",logoUri:null,address:null,contact:null},configuration:{templateVersion:1,layoutId:"product-grid",appearance:{mode:"light",preset:"forest"}}},products);
   await a.db.execAsync("COMMIT");
   assert.equal(a.sqlite.prepare("SELECT operational_engine FROM business_profiles").get()?.operational_engine,"universal");
   assert.equal(a.sqlite.prepare("SELECT COUNT(*) n FROM products").get()?.n,0);
   const session=createCanonicalSession(a.db,id),[p]=await session.catalog();
   assert.equal(p.stockUnit,products[0].stockUnit);assert.equal(p.stockQuantity,products[0].openingStock);
   const option=p.options.find(o=>o.id===(templateId==="agrivet"?"kilo":"piece"))!;
   const request={requestId:"first-sale",tenderCentavos:option.priceCentavos,lines:[{productId:p.id,optionId:option.id,inputUnits:option.quantityScale,expectedPriceCentavos:option.priceCentavos,mode:"quantity" as const}]};
   await session.prepare(request);await session.checkout(request);await session.resolve(request.requestId);
   assert.equal((await session.catalog())[0].stockQuantity,p.stockQuantity-option.stockPerOption);
   assert.equal((await snapshotBackup(a.db,async()=>"")).schemaVersion,resolveBusinessCapabilities(templateId).kitchen?27:13);
  }finally{a.sqlite.close();}
 }
});

test("AgriVet sample history is canonical and reconciles without legacy writes",async()=>{
 const a=await fixture();try{
  const id="demo-agrivet",products=demoCatalog().slice(0,4).map(agrivetSetupDraft);
  await a.db.execAsync("BEGIN IMMEDIATE");
  await createUniversalBusinessRecords(a.db,{profile:{id,name:"DEMO AgriVet",templateId:"agrivet",currency:"PHP",logoUri:null,address:null,contact:null},configuration:{templateVersion:1,layoutId:"product-grid",appearance:{mode:"light",preset:"forest"}}},products,{now:new Date(2026,11,25,23,0),days:2});
  await a.db.execAsync("COMMIT");
  const backup=await snapshotBackup(a.db,async()=>"");
  assert.equal(backup.schemaVersion,36);assert.equal(backup.tables.products.length,0);assert.equal(backup.tables.sales.length,0);assert.equal(backup.tables.audit_logs.length,0);
  assert.ok((backup.universal?.universal_sales.length??0)>0);
  assert.ok(backup.universal?.universal_products.every(p=>p.stock_unit==="gram"));
  assert.ok(backup.purchasing?.suppliers.length);assert.ok(backup.purchasing?.receipts.length);assert.ok(backup.profit?.saleCosts.length);assert.ok(backup.profit?.expenses.length);assert.equal(backup.register?.sessions.length,2);assert.ok(backup.heldOrders?.length);assert.ok(backup.universal?.stock_movements.some(m=>String(m.reference).startsWith("STOCKTAKE-DEMO")));
  assert.doesNotThrow(()=>validateBackup(backup));
 }finally{a.sqlite.close();}
});

test("v1.0.0 AgriVet backup normalizes into universal records without rewriting history",async()=>{
 const a=await fixture(),b=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency) VALUES('old','Feeds','agrivet','PHP'); INSERT INTO business_settings VALUES('old',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}'); INSERT INTO products(id,business_id,sku,name,category,subcategory,price_per_kg,sack_kg,sack_price,stock_qty,allow_peso_sale) VALUES(1,'old','F','Feed','Feeds','',40,20,750,12.5,1); INSERT INTO sales(id,business_id,invoice_no,subtotal,total_amount,amount_tendered,change_amount) VALUES(1,'old','OLD-1',40,40,50,10); INSERT INTO sale_items(business_id,sale_id,product_id,product_name,category,sale_mode,quantity_kg,unit_price,line_total) VALUES('old',1,1,'Feed','Feeds','KILO',1,40,40)");
  const old=await snapshotBackup(a.db,async()=>"");const normalized=normalizeBackupForUniversal(old);
  // node:sqlite uses null-prototype rows; JSON normalization returns plain objects.
  // Compare every field strictly without treating driver-specific prototypes as historical data.
  assert.deepEqual(normalized.tables.sales,old.tables.sales.map(row=>({...row})));assert.deepEqual(normalized.tables.sale_items,old.tables.sale_items.map(row=>({...row})));
  await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,normalized,null,new Map());await b.db.execAsync("COMMIT");
  const session=createCanonicalSession(b.db,"old");assert.equal((await session.catalog())[0].stockQuantity,12500);
  assert.equal((await session.reports()).sales.length,1);
  let snapshots=0;await activateAgriVetCutover(a.db,"old",async()=>{snapshots++;},"UPGRADE POS");
  assert.equal(snapshots,1);assert.equal(a.sqlite.prepare("SELECT operational_engine FROM business_profiles").get()?.operational_engine,"universal");
  assert.equal((await createCanonicalSession(a.db,"old").catalog())[0].stockQuantity,12500);
  assert.equal(a.sqlite.prepare("SELECT COUNT(*) n FROM sales").get()?.n,1);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("sales comparison handles neutral, negative and missing baseline",()=>{
 assert.equal(salesPercentage(11250,10000),12.5);
 assert.equal(salesPercentage(8000,10000),-20);
 assert.equal(salesPercentage(10000,10000),0);
 assert.equal(salesPercentage(0,10000),-100);
 assert.equal(salesPercentage(-5000,10000),-150);
 assert.equal(salesPercentage(10000,0),null);
 assert.equal(salesPercentage(0,0),null);
});
test("header metrics reconcile with dashboard and local calendar boundaries",async()=>{
 const a=await fixture();try{
  const id="metrics";
  await a.db.execAsync("BEGIN IMMEDIATE");
  await createUniversalBusinessRecords(a.db,{profile:{id,name:"Metrics",templateId:"general-retail",currency:"PHP",logoUri:null,address:null,contact:null},configuration:{templateVersion:1,layoutId:"product-grid",appearance:{mode:"light",preset:"forest"}}});
  await a.db.execAsync("COMMIT");
  const now=new Date(2026,11,26,12,0);
  const rows=[{date:new Date(2026,11,26,0,0),amount:12500},{date:new Date(2026,11,25,23,59),amount:10000},{date:new Date(2026,10,30,12,0),amount:8000},{date:new Date(2026,9,31,12,0),amount:5000}];
  for(const [i,r] of rows.entries())await a.db.runAsync("INSERT INTO universal_sales(business_id,id,request_id,invoice_no,total_centavos,tender_centavos,change_centavos,created_at) VALUES(?,?,?,?,?,?,0,?)",[id,i+1,"req-"+i,"INV-"+i,r.amount,r.amount,r.date.toISOString().slice(0,19).replace("T"," ")]);
  const metrics=await readSalesMetrics(a.db,id,now);
  assert.ok(metrics.refunds);
  assert.deepEqual({...metrics,refunds:{...metrics.refunds}},{todayCentavos:12500,yesterdayCentavos:10000,monthCentavos:22500,previousMonthCentavos:8000,todayCount:1,refunds:{todayRefundCentavos:0,yesterdayRefundCentavos:0,monthRefundCentavos:0,previousMonthRefundCentavos:0}});
 }finally{a.sqlite.close();}
});

test("piece CSV metadata is optional, validated and explicitly clearable",()=>{
 const header="sku,name,category,subcategory,unit_price,stock_pieces,low_stock_pieces";
 assert.equal(parseRetailUpdate(header+"\nA,Water,Drinks,,15,10,2")[0].expiryDate,undefined);
 const full=header+",batch_number,expiry_date";
 const p=parseRetailCatalog(full+"\nA,Water,Drinks,,15,10,2,B1,2027-01-25")[0];
 assert.equal(p.batchNumber,"B1");assert.equal(p.expiryDate,"2027-01-25");
 assert.equal(parseRetailUpdate(full+"\nA,Water,Drinks,,15,10,2,,")[0].expiryDate,null);
 assert.throws(()=>parseRetailCatalog(full+"\nA,Water,Drinks,,15,10,2,B1,2027-02-30"),/Expiry/);
});
test("General Retail batch metadata survives inventory CSV and backup",async()=>{
 const a=await fixture();try{
  const id="metadata";
  await a.db.execAsync("BEGIN IMMEDIATE");
  await createUniversalBusinessRecords(a.db,{profile:{id,name:"Retail",templateId:"general-retail",currency:"PHP",logoUri:null,address:null,contact:null},configuration:{templateVersion:1,layoutId:"product-grid",appearance:{mode:"light",preset:"forest"}}});
  await a.db.execAsync("COMMIT");
  const session=createCanonicalSession(a.db,id);
  const row={sku:"A",name:"Water",category:"Drinks",subcategory:"",unitPriceCentavos:1500,stockPieces:10,lowStockPieces:2,imageUri:null,batchNumber:"B1",expiryDate:"2027-01-25"};
  await session.inventory.importRetail(id,[row],"add");
  const {batchNumber,expiryDate,...oldCsv}=row;
  await session.inventory.importRetail(id,[{...oldCsv,stockPieces:12}],"update");
  const [p]=await session.catalog();assert.equal(p.batchNumber,batchNumber);assert.equal(p.expiryDate,expiryDate);assert.equal(p.stockQuantity,12);
  assert.equal((await snapshotBackup(a.db,async()=>"")).universal?.universal_products[0].expiry_date,expiryDate);
  await session.inventory.importRetail(id,[{...row,batchNumber:null,expiryDate:null}],"update");
  assert.equal((await session.catalog())[0].expiryDate,null);
 }finally{a.sqlite.close();}
});

test("variant families use independent canonical stock and survive complete restore",async()=>{
 const a=await fixture(),b=await fixture();try{
  const id="variant-store";
  await a.db.execAsync("BEGIN IMMEDIATE");
  await createUniversalBusinessRecords(a.db,{profile:{id,name:"Variants",templateId:"general-retail",currency:"PHP",logoUri:null,address:null,contact:null},configuration:{templateVersion:1,layoutId:"product-grid",appearance:{mode:"light",preset:"forest"}}});
  await a.db.execAsync("COMMIT");
  const session=createCanonicalSession(a.db,id),axes=[{name:"Size",values:["S","M"]}],combos=buildVariantCombinations(axes);
  const inputs=Object.fromEntries(combos.map((v,i)=>[v.key,{sku:"SHIRT-"+i,priceCentavos:25000+i*1000,openingStock:10+i,lowStock:2}]));
  const family=await session.inventory.createVariantFamily(id,{name:"Shirt",category:"Apparel"},axes,inputs);
  assert.equal(family.productIds.length,2);
  await assert.rejects(session.inventory.createVariantFamily(id,{name:"Duplicate",category:"Apparel"},axes,inputs));
  assert.equal(a.sqlite.prepare("SELECT COUNT(*) n FROM variant_families").get()?.n,1);
  const small=(await session.catalog()).find(p=>p.sku==="SHIRT-0")!;
  assert.equal(small.variantFamily?.attributes.Size,"S");
  await session.checkout({requestId:"shirt-sale",tenderCentavos:25000,lines:[{productId:small.id,optionId:"piece",inputUnits:1,expectedPriceCentavos:25000,mode:"quantity"}]});
  const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,15);assert.equal(backup.variants?.members.length,2);
  await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
  const restored=await createCanonicalSession(b.db,id).catalog();
  assert.equal(restored.find(p=>p.sku==="SHIRT-0")?.stockQuantity,9);
  assert.equal(restored.find(p=>p.sku==="SHIRT-1")?.stockQuantity,11);
  assert.equal(restored.find(p=>p.sku==="SHIRT-1")?.variantFamily?.name,"Shirt");
  await b.db.execAsync("BEGIN IMMEDIATE");await deleteBusinessRecords(b.db,id);await b.db.execAsync("COMMIT");
  assert.equal(b.sqlite.prepare("SELECT COUNT(*) n FROM variant_members").get()?.n,0);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("tracked batches reconcile stock, enforce FEFO, replay safely and restore",async()=>{
 const a=await fixture(),b=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
  const s=createCanonicalSession(a.db,"b");
  const id=await s.inventory.create("b",{sku:"W",name:"Water",category:"Grocery",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:2,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1}]});
  await s.inventory.enableBatches("b",id);
  await s.inventory.receiveBatch("b",id,10,"LATE","2099-12-31","delivery");
  await s.inventory.receiveBatch("b",id,4,"EARLY","2099-01-01","delivery");
  await s.inventory.receiveBatch("b",id,20,"EXPIRED","2000-01-01","delivery");
  await assert.rejects(s.inventory.adjust("b",id,"restock",1,"test"),/batch stock management/);
  const order={requestId:"batch-sale",tenderCentavos:10500,lines:[{productId:id,optionId:"piece",inputUnits:7,expectedPriceCentavos:1500,mode:"quantity" as const}]};
  await s.checkout(order);assert.equal((await s.checkout(order)).replayed,true);
  assert.deepEqual(a.sqlite.prepare("SELECT quantity FROM stock_lots ORDER BY id").all().map(v=>v.quantity),[2,7,0,20]);
  await assert.rejects(s.checkout({...order,requestId:"too-many",tenderCentavos:30000,lines:[{...order.lines[0],inputUnits:20}]}),/Insufficient eligible lot stock/);
  const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,16);
  assert.equal(backup.batches?.lot_movements.filter(m=>m.kind==="sale").length,2);
  await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
  assert.equal((await createCanonicalSession(b.db,"b").catalog())[0].stockQuantity,29);
  await b.db.execAsync("BEGIN IMMEDIATE");await deleteBusinessRecords(b.db,"b");await b.db.execAsync("COMMIT");
  assert.equal(b.sqlite.prepare("SELECT COUNT(*) n FROM stock_lots").get()?.n,0);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("tracked catalog distinguishes physical and sellable inventory",async()=>{
 const a=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal')");
  const s=createCanonicalSession(a.db,"b"),id=await s.inventory.create("b",{sku:"X",name:"X",category:"Grocery",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:2,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:100,quantityScale:1}]});
  await s.inventory.enableBatches("b",id);await s.inventory.receiveBatch("b",id,3,"OLD","2026-12-25","delivery");await s.inventory.receiveBatch("b",id,4,"NEW","2027-01-01","delivery");
  const [p]=await s.catalog();assert.equal(p.stockQuantity,9);assert.equal(sellableStock(p,"2026-12-26"),6);
  assert.equal(p.lots?.length,3);await s.inventory.deductBatch("b",id,p.lots![1].id,3,"damage","expired disposal");
  assert.equal((await s.catalog())[0].stockQuantity,6);
 }finally{a.sqlite.close();}
});

test("measured products use universal checkout and backup without mixing units",async()=>{
 const a=await fixture(),b=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
  const s=createCanonicalSession(a.db,"b");
  const cable=await s.inventory.create("b",{sku:"CABLE",name:"Cable",category:"Hardware",subcategory:"",imageUri:null,stockUnit:"millimeter",openingStock:10000,lowStock:1000,allowValueSale:false,options:[measuredOption("millimeter",8000)]});
  const water=await s.inventory.create("b",{sku:"WATER",name:"Water",category:"Drinks",subcategory:"",imageUri:null,stockUnit:"milliliter",openingStock:5000,lowStock:500,allowValueSale:false,options:[measuredOption("milliliter",1200)]});
  await s.checkout({requestId:"measured",tenderCentavos:11000,lines:[{productId:cable,optionId:"meter",inputUnits:1250,expectedPriceCentavos:8000,mode:"quantity"},{productId:water,optionId:"liter",inputUnits:750,expectedPriceCentavos:1200,mode:"quantity"}]});
  const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,17);
  await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
  const restored=await createCanonicalSession(b.db,"b").catalog();assert.equal(restored.find(p=>p.id===cable)?.stockQuantity,8750);assert.equal(restored.find(p=>p.id===water)?.stockQuantity,4250);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("production consumes ingredients atomically, adds finished stock and restores history",async()=>{
 const a=await fixture(),b=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Cafe','milk-tea-coffee','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
  const s=createCanonicalSession(a.db,"b");
  const output=await s.inventory.create("b",{sku:"TEA",name:"Milk tea",category:"Drinks",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:0,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:8000,quantityScale:1}]});
  const milk=await s.inventory.create("b",{sku:"MILK",name:"Milk",category:"Ingredients",subcategory:"",imageUri:null,stockUnit:"milliliter",openingStock:1000,lowStock:100,allowValueSale:false,options:[measuredOption("milliliter",10000)]});
  await s.inventory.enableBatches("b",milk);
  await s.inventory.saveRecipe("b",output,{ingredients:[{productId:milk,quantity:250}]});
  await s.inventory.produce("b",output,3);
  await assert.rejects(s.inventory.produce("b",output,2),/Insufficient/);
  assert.equal((await s.catalog()).find(p=>p.id===milk)?.stockQuantity,250);
  assert.equal((await s.catalog()).find(p=>p.id===output)?.stockQuantity,3);
  const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,18);assert.equal(backup.preparation?.production.length,1);
  await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
  assert.equal((await createCanonicalSession(b.db,"b").preparation(output)).recipe?.ingredients[0].quantity,250);
  await b.db.execAsync("BEGIN IMMEDIATE");await deleteBusinessRecords(b.db,"b");await b.db.execAsync("COMMIT");
  assert.equal(b.sqlite.prepare("SELECT COUNT(*) n FROM production_runs").get()?.n,0);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("prepared modifiers require selection, preserve surcharge history and replay safely",async()=>{
 const a=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Cafe','milk-tea-coffee','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
  const s=createCanonicalSession(a.db,"b"),id=await s.inventory.create("b",{sku:"TEA",name:"Tea",category:"Drinks",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:5,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:8000,quantityScale:1}]});
  await s.inventory.saveModifiers("b",id,[{id:"sugar",label:"Sugar",min:1,max:1,choices:[{id:"none",label:"No sugar",priceCentavos:0}]},{id:"extra",label:"Extra",min:0,max:1,choices:[{id:"pearls",label:"Pearls",priceCentavos:1500}]}]);
  const [p]=await s.catalog(),selections=[{groupId:"sugar",choiceIds:["none"]},{groupId:"extra",choiceIds:["pearls"]}],mod=quotePreparedModifiers(p.modifiers??[],selections,id,2);
  const base={productId:id,optionId:"piece",inputUnits:2,expectedPriceCentavos:8000,mode:"quantity" as const};
  await assert.rejects(s.checkout({requestId:"missing",tenderCentavos:20000,lines:[base]}),/Choose/);
  const order={requestId:"custom",tenderCentavos:20000,lines:[{...base,modifierSelections:selections,expectedModifierConfiguration:mod.configuration,expectedModifierExtraCentavos:mod.extraCentavos}]};
  const receipt=await s.checkout(order);assert.equal(receipt.totalCentavos,19000);assert.equal((await s.checkout(order)).replayed,true);
  assert.equal((await s.catalog())[0].stockQuantity,3);
  const detail=await s.saleDetails("universal",receipt.id);assert.match(detail[0].optionLabel,/Pearls/);
  assert.equal(detail[0].priceCentavos,9500);
  const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,27);
  assert.equal(backup.preparation?.configurations.length,1);
  assert.equal(backup.kitchenOrders?.length,1);assert.equal(backup.kitchenOrders?.[0].sale_id,receipt.id);
 }finally{a.sqlite.close();}
});

test("ingredient-only grams have no selling options and survive production and recovery",async()=>{
 const a=await fixture(),b=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Cafe','milk-tea-coffee','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
  const s=createCanonicalSession(a.db,"b");
  const flour=await s.inventory.create("b",{ingredientOnly:true,sku:"FLOUR",name:"Flour",category:"Ingredients",subcategory:"",imageUri:null,stockUnit:"gram",openingStock:1000,lowStock:100,allowValueSale:false,options:[]});
  const cake=await s.inventory.create("b",{sku:"CAKE",name:"Cake",category:"Snacks",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:0,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:8000,quantityScale:1}]});
  await assert.rejects(s.checkout({requestId:"raw-sale",tenderCentavos:100,lines:[{productId:flour,optionId:"kilo",inputUnits:1000,expectedPriceCentavos:100,mode:"quantity"}]}),/unavailable/);
  await s.inventory.saveRecipe("b",cake,{ingredients:[{productId:flour,quantity:250}]});
  await s.inventory.produce("b",cake,2);
  const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,19);
  await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
  const restored=await createCanonicalSession(b.db,"b").catalog(),raw=restored.find(p=>p.id===flour)!;
  assert.equal(raw.ingredientOnly,true);assert.equal(raw.options.length,0);assert.equal(raw.stockQuantity,500);assert.equal(restored.find(p=>p.id===cake)?.stockQuantity,2);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("ingredient-linked toppings consume stock once and preserve the sale snapshot on restore",async()=>{
 const a=await fixture(),b=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Cafe','milk-tea-coffee','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
  const s=createCanonicalSession(a.db,"b"),raw=await s.inventory.create("b",{ingredientOnly:true,sku:"P",name:"Pearls",category:"Ingredients",subcategory:"",imageUri:null,stockUnit:"gram",openingStock:100,lowStock:10,allowValueSale:false,options:[]});
  const id=await s.inventory.create("b",{sku:"T",name:"Tea",category:"Drinks",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:5,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:8000,quantityScale:1}]});
  await s.inventory.enableBatches("b",raw);
  await s.inventory.saveModifiers("b",id,[{id:"extra",label:"Extra",min:0,max:1,choices:[{id:"pearls",label:"Pearls",priceCentavos:1500,ingredients:[{productId:raw,quantity:25}]}]}]);
  const p=(await s.catalog()).find(p=>p.id===id)!,selections=[{groupId:"extra",choiceIds:["pearls"]}],mod=quotePreparedModifiers(p.modifiers??[],selections,id,2);
  const order={requestId:"addon-sale",tenderCentavos:19000,lines:[{productId:id,optionId:"piece",inputUnits:2,expectedPriceCentavos:8000,mode:"quantity" as const,modifierSelections:selections,expectedModifierConfiguration:mod.configuration,expectedModifierExtraCentavos:mod.extraCentavos}]};
  const receipt=await s.checkout(order);assert.equal(receipt.totalCentavos,19000);assert.equal((await s.checkout(order)).replayed,true);
  const catalog=await s.catalog();assert.equal(catalog.find(p=>p.id===raw)?.stockQuantity,50);assert.equal(catalog.find(p=>p.id===id)?.stockQuantity,3);
  const larger=quotePreparedModifiers(p.modifiers??[],selections,id,3);
  await assert.rejects(s.checkout({...order,requestId:"too-many",tenderCentavos:28500,lines:[{...order.lines[0],inputUnits:3,expectedModifierExtraCentavos:larger.extraCentavos}]}),/Insufficient/);
  const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,27);assert.equal(backup.kitchenOrders?.length,1);assert.equal(backup.modifierConsumptions?.length,1);
  await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
  assert.equal((await createCanonicalSession(b.db,"b").catalog()).find(p=>p.id===raw)?.stockQuantity,50);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("made-to-order base recipes and overlapping toppings consume ingredients once and recover",async()=>{
 const a=await fixture(),b=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Cafe','milk-tea-coffee','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
  const s=createCanonicalSession(a.db,"b"),raw=await s.inventory.create("b",{ingredientOnly:true,sku:"M",name:"Milk",category:"Ingredients",subcategory:"",imageUri:null,stockUnit:"milliliter",openingStock:1000,lowStock:100,allowValueSale:false,options:[]});
  const draft={sku:"T",name:"Tea",category:"Drinks",subcategory:"",imageUri:null,stockUnit:"piece" as const,openingStock:0,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece" as const,stockPerOption:1,priceCentavos:8000,quantityScale:1}]};
  const id=await s.inventory.create("b",draft),second=await s.inventory.create("b",{...draft,sku:"T2",name:"Second tea"});
  const recipe={ingredients:[{productId:raw,quantity:200}]};
  await s.inventory.enableBatches("b",raw);await s.inventory.saveRecipe("b",id,recipe,true);await s.inventory.saveRecipe("b",second,recipe,true);
  await assert.rejects(s.inventory.produce("b",id,1),/checkout/);
  await assert.rejects(s.inventory.adjust("b",id,"restock",1,"manual"),/finished stock/);
  await s.inventory.saveModifiers("b",id,[{id:"extra",label:"Extra",min:0,max:1,choices:[{id:"milk",label:"Extra milk",priceCentavos:1500,ingredients:[{productId:raw,quantity:50}]}]}]);
  const items=await s.catalog(),p=items.find(p=>p.id===id)!,p2=items.find(p=>p.id===second)!,selections=[{groupId:"extra",choiceIds:["milk"]}];
  const cart=appendCanonicalLine([],p,"piece",2,"quantity",selections);
  assert.equal(remainingCanonicalStock(cart,p2),2);
  assert.equal(createCartAvailability(cart)(p2),remainingCanonicalStock(cart,p2));
  assert.throws(()=>appendCanonicalLine(cart,p2,"piece",3),/Insufficient/);
  const order={requestId:"mto",tenderCentavos:19000,lines:checkoutLines(cart)};
  assert.equal(order.lines[0].expectedRecipeConfiguration,recipeConfiguration(recipe,id));
  const receipt=await s.checkout(order);assert.equal(receipt.totalCentavos,19000);assert.equal((await s.checkout(order)).replayed,true);
  assert.equal((await s.catalog()).find(p=>p.id===raw)?.stockQuantity,500);assert.equal((await s.catalog()).find(p=>p.id===id)?.stockQuantity,0);
  await assert.rejects(s.checkout({...order,requestId:"too-many",tenderCentavos:57000,lines:[...order.lines,...order.lines,...order.lines]}),/Insufficient/);
  assert.equal((await s.catalog()).find(p=>p.id===raw)?.stockQuantity,500);
  const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,27);assert.equal(backup.kitchenOrders?.length,1);assert.equal(backup.modifierConsumptions?.length,1);
  await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
  const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.preparation(id)).madeToOrder,true);assert.equal((await restored.checkout(order)).replayed,true);assert.equal((await restored.catalog()).find(p=>p.id===raw)?.stockQuantity,500);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("service sales use the shared checkout without creating inventory movements, including AgriVet",async()=>{
 const a=await fixture(),b=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Feeds','agrivet','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
  const s=createCanonicalSession(a.db,"b");
  const id=await s.inventory.create("b",{service:true,sku:"DELIVERY",name:"Delivery",category:"Services",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:0,lowStock:0,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:5000,quantityScale:1}]});
  await assert.rejects(s.inventory.adjust("b",id,"restock",1,"manual"),/Services do not hold inventory/);
  await assert.rejects(s.inventory.enableBatches("b",id),/cannot track/);
  const p=(await s.catalog()).find(p=>p.id===id)!;assert.equal(p.service,true);
  const cart=appendCanonicalLine([],p,"piece",2);
  const order={requestId:"delivery",tenderCentavos:10000,lines:checkoutLines(cart)};
  const receipt=await s.checkout(order);assert.equal(receipt.totalCentavos,10000);assert.equal((await s.checkout(order)).replayed,true);
  assert.equal(a.sqlite.prepare("SELECT COUNT(*) n FROM stock_movements WHERE product_id=?").get(id)?.n,0);
  const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,22);assert.equal(backup.services?.length,1);
  await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
  const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.catalog()).find(p=>p.id===id)?.service,true);assert.equal((await restored.checkout(order)).replayed,true);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("receipt-linked refunds preserve original sale, restore eligible stock once and survive recovery",async()=>{
 const a=await fixture(),b=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Retail','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
  const s=createCanonicalSession(a.db,"b"),draft={sku:"P",name:"Product",category:"Retail",subcategory:"",imageUri:null,stockUnit:"piece" as const,openingStock:5,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece" as const,stockPerOption:1,priceCentavos:5000,quantityScale:1}]};
  const id=await s.inventory.create("b",draft),service=await s.inventory.create("b",{...draft,sku:"S",name:"Delivery",service:true,openingStock:0,lowStock:0});
  const sale=await s.checkout({requestId:"refund-sale",tenderCentavos:15000,lines:[{productId:id,optionId:"piece",inputUnits:2,expectedPriceCentavos:5000,mode:"quantity"},{productId:service,optionId:"piece",inputUnits:1,expectedPriceCentavos:5000,mode:"quantity"}]});
  const before=await s.refundLines(sale.id);assert.equal(before[0].canRestock,true);assert.equal(before[1].canRestock,false);
  await assert.rejects(s.refund({saleId:sale.id,requestId:"bad-service",reason:"Cancel",lines:[{lineNo:2,restock:true}]}),/cannot be returned/);
  const req={saleId:sale.id,requestId:"rf1",reason:"Returned in sellable condition",lines:[{lineNo:1,restock:true}]};
  const receipt=await s.refund(req);assert.equal(receipt.totalCentavos,10000);assert.equal((await s.refund(req)).replayed,true);
  await assert.rejects(s.refund({...req,requestId:"duplicate"}),/already refunded/);
  await s.refund({saleId:sale.id,requestId:"rf2",reason:"Delivery cancelled",lines:[{lineNo:2,restock:false}]});
  assert.equal((await s.catalog()).find(p=>p.id===id)?.stockQuantity,5);
  assert.equal((await s.refundSummary("","")).totalCentavos,15000);
  assert.equal(a.sqlite.prepare("SELECT total_centavos FROM universal_sales WHERE id=?").get(sale.id)?.total_centavos,15000);
  const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,23);assert.equal(backup.refunds?.refunds.length,2);
  await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
  const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.refund(req)).replayed,true);assert.equal((await restored.catalog()).find(p=>p.id===id)?.stockQuantity,5);
  assert.equal((await restored.refundSummary("","")).totalCentavos,15000);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("partial returns conserve centavos across repeated returns",()=>{
 assert.equal(refundAmount(100,3,0,1),33);assert.equal(refundAmount(100,3,1,1),33);assert.equal(refundAmount(100,3,2,1),34);
 assert.throws(()=>refundAmount(100,3,2,2),/remaining/);
});
test("partial refunds reconcile quantities and preserve replay through backup",async()=>{
 const a=await fixture(),b=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Retail','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
  const s=createCanonicalSession(a.db,"b"),id=await s.inventory.create("b",{sku:"P",name:"Product",category:"Retail",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:8,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:5000,quantityScale:1}]});
  const sale=await s.checkout({requestId:"partial-sale",tenderCentavos:20000,lines:[{productId:id,optionId:"piece",inputUnits:4,expectedPriceCentavos:5000,mode:"quantity"}]});
  const req={saleId:sale.id,requestId:"part-1",reason:"Returned two",lines:[{lineNo:1,restock:true,quantity:2}]};
  assert.equal((await s.refund(req)).totalCentavos,10000);assert.equal((await s.refund(req)).replayed,true);
  assert.equal((await s.refundLines(sale.id))[0].remainingUnits,2);
  await assert.rejects(s.refund({...req,requestId:"over",lines:[{lineNo:1,restock:true,quantity:3}]}),/remaining/);
  await s.refund({...req,requestId:"part-2",lines:[{lineNo:1,restock:false,quantity:1}]});
  const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,24);
  await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
  const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.refund(req)).replayed,true);
  assert.equal((await restored.refundLines(sale.id))[0].remainingUnits,1);
  await restored.refund({...req,requestId:"part-3",lines:[{lineNo:1,restock:true,quantity:1}]});
  assert.equal((await restored.refundLines(sale.id))[0].refunded,true);
  assert.equal((await restored.catalog())[0].stockQuantity,7);
  assert.equal((await restored.refundSummary("","")).totalCentavos,20000);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("serialized stock and standalone deposit liabilities survive backup and replay",async()=>{
 const a=await fixture(),b=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Retail','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
  const s=createCanonicalSession(a.db,"b"),id=await s.inventory.create("b",{sku:"DEVICE",name:"Device",category:"Electronics",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:2,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:5000,quantityScale:1}]});
  await s.inventory.enrollSerials("b",id,["A1","A2"],365);
  await assert.rejects(s.inventory.receiveSerials("b",id,["A1"]));
  await s.inventory.receiveSerials("b",id,["A3"]);
  const p=(await s.catalog()).find(p=>p.id===id)!;
  assert.throws(()=>appendCanonicalLine([],p,"piece",1),/serial/i);
  const cart=appendCanonicalLine([],p,"piece",1,"quantity",[],["A1"]);
  const order={requestId:"serial-sale",tenderCentavos:5000,lines:checkoutLines(cart)};
  const sale=await s.checkout(order);assert.equal((await s.checkout(order)).replayed,true);
  await assert.rejects(s.checkout({...order,requestId:"serial-duplicate"}),/serial/i);
  assert.equal((await s.refundLines(sale.id))[0].canRestock,false);
  const deposit={requestId:"deposit-one",label:"Water container",quantity:3,unitCentavos:15000};
  const issued=await s.issueDeposit(deposit);assert.equal(issued.totalCentavos,45000);
  assert.equal((await s.issueDeposit(deposit)).replayed,true);
  const returned={requestId:"return-one",depositId:issued.id,quantity:1};
  assert.equal((await s.returnDeposit(returned)).totalCentavos,15000);
  assert.equal((await s.returnDeposit(returned)).replayed,true);
  await assert.rejects(s.returnDeposit({...returned,requestId:"excess",quantity:3}),/outstanding/);
  const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,25);
  await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
  const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.catalog()).find(p=>p.id===id)?.stockQuantity,2);
  assert.equal((await restored.serialRecords()).units.find(u=>u.serial==="A1")?.sale_id,sale.id);
  assert.equal((await restored.depositBalances())[0].remaining,2);
  assert.equal((await restored.checkout(order)).replayed,true);
  assert.equal((await restored.issueDeposit(deposit)).replayed,true);
  assert.equal((await restored.returnDeposit(returned)).replayed,true);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("refund-aware metrics use the actual refund day, preserve gross totals and allow negative net sales",async()=>{
 const a=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Retail','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
  const s=createCanonicalSession(a.db,"b"),id=await s.inventory.create("b",{sku:"P",name:"Product",category:"Retail",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:4,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:5000,quantityScale:1}]});
  const sale=await s.checkout({requestId:"yesterday-sale",tenderCentavos:5000,lines:[{productId:id,optionId:"piece",inputUnits:1,expectedPriceCentavos:5000,mode:"quantity"}]});
  const now=new Date(2026,11,26,12),yesterday=new Date(2026,11,25,12),timestamp=(d:Date)=>d.toISOString().slice(0,19).replace("T"," ");
  await a.db.runAsync("UPDATE universal_sales SET created_at=? WHERE business_id=? AND id=?",[timestamp(yesterday),"b",sale.id]);
  const refund=await s.refund({saleId:sale.id,requestId:"refund-today",reason:"Returned",lines:[{lineNo:1,restock:false}]});
  await a.db.runAsync("UPDATE sale_refunds SET created_at=? WHERE business_id=? AND id=?",[timestamp(now),"b",refund.id]);
  const metrics=await readSalesMetrics(a.db,"b",now);
  assert.equal(metrics.todayCentavos,0);assert.equal(metrics.yesterdayCentavos,5000);
  assert.equal(metrics.refunds?.todayRefundCentavos,5000);assert.equal(metrics.refunds?.yesterdayRefundCentavos,0);
  const summary=await s.refundSummary("2026-12-26","2026-12-26");assert.equal(summary.grossCentavos,0);assert.equal(summary.netCentavos,-5000);
  assert.equal((await s.refundSummary("2026-12-25","2026-12-26")).netCentavos,0);
 }finally{a.sqlite.close();}
});

test("barcode aliases preserve leading zeros, reject conflicts and restore with the business",async()=>{
 const a=await fixture(),b=await fixture();try{
  a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Retail','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
  const s=createCanonicalSession(a.db,"b"),draft={sku:"WATER",name:"Water",category:"Retail",subcategory:"",imageUri:null,stockUnit:"piece" as const,openingStock:4,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece" as const,stockPerOption:1,priceCentavos:5000,quantityScale:1}]};
  const id=await s.inventory.create("b",{...draft,barcodes:["001234","BOX-A"]});
  await assert.rejects(s.inventory.create("b",{...draft,sku:"OTHER",barcodes:["box-a"]}),/barcode/i);
  await assert.rejects(s.inventory.create("b",{...draft,sku:"001234"}),/barcode/i);
  await assert.rejects(s.inventory.create("b",{...draft,sku:"OTHER",barcodes:["water"]}),/SKU/i);
  const products=await s.catalog(),match=findBarcodeProduct(products,"001234");
  assert.equal(match.status,"matched");if(match.status==="matched")assert.equal(match.product.id,id);
  assert.equal(findBarcodeProduct(products,"1234").status,"not-found");
  assert.equal(findBarcodeProduct(products,"water").status,"matched");
  await s.inventory.edit("b",id,{...draft,barcodes:["001234","NEW-A"]});
  assert.equal(findBarcodeProduct(await s.catalog(),"BOX-A").status,"not-found");
  const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,26);
  await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
  assert.equal(findBarcodeProduct(await createCanonicalSession(b.db,"b").catalog(),"001234").status,"matched");
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("food checkout creates one kitchen ticket and preserves preparation status on recovery",async()=>{
 const a=await fixture(),b=await fixture();try{
 a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Cafe','milk-tea-coffee','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
 const s=createCanonicalSession(a.db,"b"),id=await s.inventory.create("b",{sku:"TEA",name:"Tea",category:"Drinks",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:3,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:5000,quantityScale:1}]});
 const order={requestId:"kitchen",tenderCentavos:5000,lines:[{productId:id,optionId:"piece",inputUnits:1,expectedPriceCentavos:5000,mode:"quantity" as const}]};
 const receipt=await s.checkout(order);await s.checkout(order);assert.equal((await s.kitchenQueue()).length,1);
 await s.advanceKitchen(receipt.id,"received");await s.advanceKitchen(receipt.id,"preparing");
 const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,27);
 await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
 const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.kitchenQueue())[0].status,"ready");await restored.advanceKitchen(receipt.id,"ready");assert.equal((await restored.kitchenQueue()).length,0);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("exchange and deposit checkout settle atomically and recover without duplicate stock or credit",async()=>{
 const a=await fixture(),b=await fixture();try{
 a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Retail','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
 const s=createCanonicalSession(a.db,"b"),id=await s.inventory.create("b",{sku:"P",name:"Product",category:"Retail",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:5,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:5000,quantityScale:1}]});
 const line={productId:id,optionId:"piece",inputUnits:1,expectedPriceCentavos:5000,mode:"quantity" as const};
 const first=await s.checkout({requestId:"original",tenderCentavos:5000,lines:[line]});
 const exchange={requestId:"exchange1",tenderCentavos:0,lines:[line],settlement:{kind:"exchange" as const,expectedRefundCentavos:5000,refund:{saleId:first.id,reason:"Exchange",lines:[{lineNo:1,restock:true}]}}};
 await assert.rejects(s.checkout({...exchange,lines:[{...line,inputUnits:100}]}));
 assert.equal((await s.refundLines(first.id))[0].remainingUnits,1);
 await s.checkout(exchange);assert.equal((await s.checkout(exchange)).replayed,true);
 const deposit={requestId:"deposit-sale",tenderCentavos:20000,lines:[line],settlement:{kind:"deposit" as const,label:"Container",quantity:1,unitCentavos:15000}};
 await s.checkout(deposit);assert.equal((await s.depositBalances())[0].remaining,1);
 const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,28);
 await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
 const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.checkout(exchange)).replayed,true);assert.equal((await restored.checkout(deposit)).replayed,true);assert.equal((await restored.settlements()).length,2);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("warranty replacement consumes one available serial and survives recovery",async()=>{
 const a=await fixture(),b=await fixture();try{
 a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Retail','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
 const s=createCanonicalSession(a.db,"b"),id=await s.inventory.create("b",{sku:"DEVICE",name:"Device",category:"Electronics",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:2,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:5000,quantityScale:1}]});
 await s.inventory.enrollSerials("b",id,["A1","A2"],365);
 const p=(await s.catalog()).find(p=>p.id===id)!;
 await s.checkout({requestId:"warranty-sale",tenderCentavos:5000,lines:checkoutLines(appendCanonicalLine([],p,"piece",1,"quantity",[],["A1"]))});
 const claim={requestId:"claim1",productId:id,originalSerial:"A1",replacementSerial:"A2",reason:"Defective"};
 await s.replaceWarranty(claim);assert.equal((await s.replaceWarranty(claim)).replayed,true);
 assert.equal((await s.catalog()).find(p=>p.id===id)?.stockQuantity,0);
 const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,28);
 await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
 const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.replaceWarranty(claim)).replayed,true);assert.equal((await restored.warrantyClaims()).length,1);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("new retail presets create distinct valid catalogs, sell measured and piece products, and restore",async()=>{
 for(const templateId of ["hardware-construction","grocery-convenience","pharmacy-medical-supplies"] as const){
 const a=await fixture(),b=await fixture();try{
 const products=demoSpecialtyRetail(templateId);assert.equal(products.length,80);assert.equal(new Set(products.map(p=>p.sku)).size,80);
 await a.db.execAsync("BEGIN IMMEDIATE");await createUniversalBusinessRecords(a.db,{profile:{id:"b",name:"Store",logoUri:null,address:null,contact:null,templateId,currency:"PHP"},configuration:{templateVersion:1,layoutId:"product-grid",appearance:{mode:"light",preset:"forest"}}},products);await a.db.execAsync("COMMIT");
 const session=createCanonicalSession(a.db,"b"),items=await session.catalog();assert.equal(items.length,80);
 for(const unit of templateId==="hardware-construction"?["piece","gram","millimeter","milliliter"]:["piece"]){
 const product=items.find(p=>p.stockUnit===unit)!;assert.ok(product);
 const option=product.options[0],input=option.quantityScale,cart=appendCanonicalLine([],product,option.id,input);
 const receipt=await session.checkout({requestId:"sale-"+unit,tenderCentavos:option.priceCentavos,lines:checkoutLines(cart)});assert.equal(receipt.totalCentavos,option.priceCentavos);
 }
 const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.tables.business_profiles[0].template_id,templateId);
 await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
 assert.equal((await createCanonicalSession(b.db,"b").catalog()).length,80);
 }finally{a.sqlite.close();b.sqlite.close();}
 }
});

import {saveBusinessFeatures,readBusinessFeatures} from "./business-features";
import {defaultBusinessFeatures,toggleBusinessFeature} from "../templates/business-features";
test("business capability selection survives restore and protects dependent products",async()=>{const a=await fixture(),b=await fixture();try{await a.db.execAsync("BEGIN IMMEDIATE");await createUniversalBusinessRecords(a.db,{profile:{id:"b",name:"Mixed",logoUri:null,address:null,contact:null,templateId:"agrivet",currency:"PHP"},configuration:{templateVersion:1,layoutId:"product-grid",appearance:{mode:"light",preset:"forest"}}},[]);await a.db.execAsync("COMMIT");const features=toggleBusinessFeature(defaultBusinessFeatures("agrivet"),"recipes",true);await saveBusinessFeatures(a.db,"b",features);const s=createCanonicalSession(a.db,"b");await s.inventory.create("b",{sku:"CUP",name:"Cup",category:"Drinks",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:5,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:5000,quantityScale:1}]});await assert.rejects(saveBusinessFeatures(a.db,"b",defaultBusinessFeatures("agrivet")));const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,30);await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");assert.deepEqual(await readBusinessFeatures(b.db,"b"),features);assert.equal((await createCanonicalSession(b.db,"b").catalog()).length,1);}finally{a.sqlite.close();b.sqlite.close();}});

test("five specialized presets create valid synthetic catalog and recover sales and services",async()=>{
 for(const templateId of SPECIALIZED_TEMPLATE_IDS){
  const a=await fixture(),b=await fixture();try{
   const products=demoSpecializedCatalog(templateId),id="demo-"+templateId;
   assert.equal(products.length,80);assert.equal(new Set(products.map(p=>p.sku)).size,80);
   await a.db.execAsync("BEGIN IMMEDIATE");
   await createUniversalBusinessRecords(a.db,{profile:{id,name:"DEMO specialized",templateId,currency:"PHP",logoUri:null,address:null,contact:null},configuration:{templateVersion:1,layoutId:"product-grid",appearance:{mode:"light",preset:"forest"}}},products,{now:new Date(2026,11,25,23),days:2});
   await a.db.execAsync("COMMIT");
   const session=createCanonicalSession(a.db,id),items=await session.catalog();assert.equal(items.length,80);
   const item=items.find(p=>p.service)??items.find(p=>p.stockQuantity>0)!;const option=item.options[0];
   const cart=appendCanonicalLine([],item,option.id,option.quantityScale);
   const receipt=await session.checkout({requestId:"specialized-sale",tenderCentavos:option.priceCentavos,lines:checkoutLines(cart)});assert.equal(receipt.totalCentavos,option.priceCentavos);
   if(item.service)assert.equal((await session.catalog()).find(p=>p.id===item.id)?.stockQuantity,0);
   const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.tables.business_profiles[0].template_id,templateId);assert.ok(backup.universal!.universal_sales.length>1);
   await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
   assert.equal((await createCanonicalSession(b.db,id).catalog()).length,80);
  }finally{a.sqlite.close();b.sqlite.close();}
 }
});

test("dashboard summarizes recent receipts in bounded queries without changing item order",async()=>{
 const a=await fixture();try{
  const id="metrics-summary";
  await a.db.execAsync("BEGIN IMMEDIATE");
  await createUniversalBusinessRecords(a.db,{profile:{id,name:"Store",templateId:"general-retail",currency:"PHP",logoUri:null,address:null,contact:null},configuration:{templateVersion:1,layoutId:"product-grid",appearance:{mode:"light",preset:"forest"}}},demoRetailCatalog().slice(0,2).map(pieceSetupDraft));
  await a.db.execAsync("COMMIT");
  const session=createCanonicalSession(a.db,id),products=await session.catalog();
  const cart=products.reduce((lines,p)=>appendCanonicalLine(lines,p,p.options[0].id,1),[] as ReturnType<typeof appendCanonicalLine>);
  const total=cart.reduce((sum,l)=>sum+l.quote.lineTotalCentavos,0);
  for(let i=0;i<3;i++)await session.checkout({requestId:"summary-"+i,tenderCentavos:total,lines:checkoutLines(cart)});
  let batches=0;const db:CheckoutDatabase={...a.db,async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){if(sql.includes("GROUP_CONCAT(product_name"))batches++;return a.db.getAllAsync<T>(sql,params);}};
  const summary=await readHistoryDashboard(db,id);assert.equal(summary.sales.length,3);assert.equal(batches,1);
  for(const receipt of summary.sales){assert.equal(receipt.item_count,2);assert.equal(receipt.items_summary,products.map(p=>p.name).join(", "));}
 }finally{a.sqlite.close();}
});

test("receipt preferences migrate from v31 and PDF model uses committed history, not current prices",async()=>{
 const {sqlite,db}=await fixture();try{
 sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store & <Shop>','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
 sqlite.exec("DROP TABLE receipt_preferences; PRAGMA user_version=31");
 let snapshots=0;await migrateDatabase(db,async()=>{snapshots++;});assert.equal(snapshots,1);
 assert.equal(await readReceiptAutoSave(db,"b"),true);
 await writeReceiptAutoSave(db,"b",false);assert.equal(await readReceiptAutoSave(db,"b"),false);
 await assert.rejects(readReceiptAutoSave(db,"wrong"),/Business unavailable/);
 const session=createCanonicalSession(db,"b");
 const id=await session.inventory.create("b",{sku:"W",name:"Water <Large>",category:"Grocery",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:10,lowStock:2,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1}]});
 const line={productId:id,optionId:"piece",inputUnits:2,expectedPriceCentavos:1500,mode:"quantity" as const};
 const sale=await session.checkout({requestId:"pdf-test",tenderCentavos:5000,lines:[line]});
 const doc=await readReceiptDocument(db,"b",{source:"universal",id:sale.id});
 assert.equal(doc.sale.total_centavos,3000);assert.equal(doc.sale.change_centavos,2000);
 const html=receiptHtml(doc);assert.ok(html.includes("Store &amp; &lt;Shop&gt;"));assert.ok(html.includes("Water &lt;Large&gt;"));assert.ok(html.includes("PHP 30.00"));assert.ok(html.includes("Non-fiscal receipt"));
 assert.equal(receiptLogoData("not-an-image"),null);
 assert.equal(receiptLogoData("iVBORw0KGgo="),"data:image/png;base64,iVBORw0KGgo=");
 await assert.rejects(readReceiptDocument(db,"b",{source:"universal",id:99999}),/no longer available/);
 const backup=await snapshotBackup(db,async()=>"");assert.equal(backup.schemaVersion,13);
 assert.equal(Object.prototype.hasOwnProperty.call(backup,"receipt_preferences"),false);
 }finally{sqlite.close();}
});
test("receipt PDF cash totals distinguish deposit and exchange credit from product revenue",()=>{
 const sale={id:1,source:"universal" as const,invoice_no:"UP-1",created_at:"2026-12-28",total_centavos:5000,tender_centavos:5000,change_centavos:0};
 assert.deepEqual(receiptCashTotals(sale,{kind:"deposit",cash_centavos:20000,adjustment_centavos:15000,deposit_label:"Container"}),{total:5000,adjustment:15000,due:20000,cash:20000,change:0});
 assert.deepEqual(receiptCashTotals({...sale,tender_centavos:6000,change_centavos:1000},{kind:"exchange",cash_centavos:0,adjustment_centavos:6000,deposit_label:null}),{total:5000,adjustment:-6000,due:-1000,cash:0,change:1000});
 assert.throws(()=>receiptCashTotals(sale,{kind:"deposit",cash_centavos:1,adjustment_centavos:15000,deposit_label:null}),/does not reconcile/);
});

test("supplier receipt cost and stock movement are atomic and survive backup/restore",async()=>{
 const a=await fixture(),b=await fixture();try{
 a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal'); INSERT INTO business_settings VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
 const session=createCanonicalSession(a.db,"b");
 const id=await session.inventory.create("b",{sku:"S",name:"Stock",category:"Grocery",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:10,lowStock:2,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1}]});
 const supplier=await session.inventory.saveSupplier("b",null,{name:"ABC Supply",contact:"",notes:""});
 await session.inventory.adjust("b",id,"restock",20,"Delivery 1",{supplierId:supplier,totalCentavos:20000});
 await session.inventory.saveSupplier("b",supplier,{name:"New supplier name",contact:"",notes:""});
 await session.inventory.archiveSupplier("b",supplier,true);
 await assert.rejects(session.inventory.adjust("b",id,"restock",5,"Invalid delivery",{supplierId:supplier,totalCentavos:5000}),/active supplier/);
 assert.equal((await session.catalog())[0].stockQuantity,30);
 const history=await session.purchases(supplier);assert.equal(history.count,1);assert.equal(history.rows[0].supplier_name,"ABC Supply");assert.equal(history.rows[0].quantity,20);assert.equal(history.rows[0].total_centavos,20000);
 await session.inventory.adjust("b",id,"restock",1,"Free sample",{supplierId:null,totalCentavos:0});
 await session.inventory.adjust("b",id,"restock",1,"No cost entered");
 const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,32);assert.equal(backup.purchasing?.receipts.length,2);
 const corrupt=JSON.parse(JSON.stringify(backup));corrupt.purchasing.receipts[0].movement_id=999999;
 assert.throws(()=>validateBackup(corrupt),/Purchase movement mismatch/);
 await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
 const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.catalog())[0].stockQuantity,32);assert.equal((await restored.suppliers())[0].archived,1);assert.equal((await restored.purchases()).count,2);
 await b.db.execAsync("BEGIN IMMEDIATE");await deleteBusinessRecords(b.db,"b");await b.db.execAsync("COMMIT");
 assert.equal(b.sqlite.prepare("SELECT COUNT(*) n FROM purchase_receipts").get()?.n,0);assert.equal(b.sqlite.prepare("SELECT COUNT(*) n FROM suppliers").get()?.n,0);
 }finally{a.sqlite.close();b.sqlite.close();}
});
test("schema 32 database upgrades add purchasing without changing existing records",async()=>{
 const {sqlite,db}=await fixture();try{
 sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal'); DROP TABLE purchase_receipts; DROP TABLE suppliers; PRAGMA user_version=32");
 let snapshots=0;await migrateDatabase(db,async()=>{snapshots++;});assert.equal(snapshots,1);
 assert.equal(sqlite.prepare("PRAGMA user_version").get()?.user_version,SCHEMA_VERSION);
 assert.equal(sqlite.prepare("SELECT name FROM business_profiles WHERE id='b'").get()?.name,"Store");
 assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM suppliers").get()?.n,0);
 }finally{sqlite.close();}
});

test("weighted-average pools conserve centavos and unknown stock is never zero-valued",()=>{
 assert.equal(replayCostPool([{delta:10,balance_after:10,incoming:1000},{delta:5,balance_after:15,incoming:1000}],15),2000);
 assert.equal(allocateCost(2000,15,3),400);
 assert.equal(replayCostPool([{delta:3,balance_after:3,incoming:null},{delta:5,balance_after:8,incoming:1000}],8),null);
 assert.equal(replayCostPool([{delta:3,balance_after:3,incoming:null},{delta:-3,balance_after:0,incoming:null},{delta:5,balance_after:5,incoming:1000}],5),1000);
 assert.equal(replayCostPool([{delta:3,balance_after:3,incoming:100},{delta:-1,balance_after:2,incoming:null},{delta:-1,balance_after:1,incoming:null}],1),34);
});
test("profit snapshots remain stable after restock, partial return and backup; unknown costs stay incomplete",async()=>{
 const a=await fixture(),b=await fixture();try{
 a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal'); INSERT INTO business_settings VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
 const session=createCanonicalSession(a.db,"b"),day=profitTestDay(new Date());
 const product=await session.inventory.create("b",{sku:"KNOWN",name:"Known stock",category:"Grocery",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:0,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1}]});
 await session.inventory.adjust("b",product,"restock",10,"Delivery 1",{supplierId:null,totalCentavos:1000});
 await session.inventory.adjust("b",product,"restock",5,"Delivery 2",{supplierId:null,totalCentavos:1000});
 const request={requestId:"known-sale",tenderCentavos:5000,lines:[{productId:product,optionId:"piece",inputUnits:3,expectedPriceCentavos:1500,mode:"quantity" as const}]};
 const sale=await session.checkout(request);assert.equal((await session.checkout(request)).replayed,true);
 const expense=await session.addExpense({day,category:"Rent",description:"Test",amountCentavos:500});
 let report=await session.profit(day,day);assert.equal(report.cogs,400);assert.equal(report.netEarnings,3600);
 await session.inventory.adjust("b",product,"restock",5,"Higher cost delivery",{supplierId:null,totalCentavos:5000});
 await session.refund({saleId:sale.id,requestId:"partial",reason:"Return",lines:[{lineNo:1,quantity:1,restock:true}]});
 report=await session.profit(day,day);assert.equal(report.netSales,3000);assert.equal(report.cogs,267);assert.equal(report.netEarnings,2233);
 await session.voidExpense(expense,"Incorrect entry");assert.equal((await session.profit(day,day)).expenses,0);
 const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,34);assert.equal(backup.profit?.saleCosts.length,1);
 const corrupt=JSON.parse(JSON.stringify(backup));corrupt.profit.costAdditions[0].cost_centavos=999;assert.throws(()=>validateBackup(corrupt),/Refund cost allocation mismatch/);
 await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
 const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.profit(day,day)).cogs,267);assert.equal((await restored.expenses(day,day)).rows[0].void_reason,"Incorrect entry");
 const unknown=await restored.inventory.create("b",{sku:"UNKNOWN",name:"Opening stock",category:"Grocery",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:2,lowStock:0,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1}]});
 await restored.checkout({requestId:"unknown-sale",tenderCentavos:1500,lines:[{productId:unknown,optionId:"piece",inputUnits:1,expectedPriceCentavos:1500,mode:"quantity"}]});
 const incomplete=await restored.profit(day,day);assert.equal(incomplete.unknownLines,1);assert.equal(incomplete.netEarnings,null);assert.equal(incomplete.netSales,4500);
 await b.db.execAsync("BEGIN IMMEDIATE");await deleteBusinessRecords(b.db,"b");await b.db.execAsync("COMMIT");
 assert.equal(b.sqlite.prepare("SELECT COUNT(*) n FROM operating_expenses").get()?.n,0);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("cash register boundaries exclude earlier sales, reconcile refunds, and survive restore",async()=>{
 const a=await fixture(),b=await fixture();try{
 a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal'); INSERT INTO business_settings VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
 const session=createCanonicalSession(a.db,"b"),day=profitTestDay(new Date());
 const id=await session.inventory.create("b",{sku:"CASH",name:"Stock",category:"Grocery",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:10,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1}]});
 const request={requestId:"before",tenderCentavos:2000,lines:[{productId:id,optionId:"piece",inputUnits:1,expectedPriceCentavos:1500,mode:"quantity" as const}]};
 await session.checkout(request);
 const register=await session.openRegister(10000);await assert.rejects(session.openRegister(0),/existing register/);
 const sale=await session.checkout({...request,requestId:"inside"});await session.checkout({...request,requestId:"inside"});
 await session.moveCash(register,"in",500,"Float");await session.moveCash(register,"out",200,"Supplies");
 assert.equal((await session.register())?.expected,11800);
 await session.refund({saleId:sale.id,requestId:"refund-register",reason:"Return",lines:[{lineNo:1,restock:true}]});
 assert.equal((await session.register())?.expected,10300);
 await assert.rejects(session.closeRegister(register,10300,"",11800),/changed/);
 await assert.rejects(session.closeRegister(register,10200,"",10300),/note/);
 await session.closeRegister(register,10200,"Short count",10300);assert.equal(await session.register(),null);
 await session.checkout({...request,requestId:"after"});
 const rows=await session.registerReport(day,day);assert.equal(rows[0].sales,1500);assert.equal(rows[0].difference,-100);
 const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,35);
 const invalid=JSON.parse(JSON.stringify(backup));invalid.register.sessions[0].expected=1;assert.throws(()=>validateBackup(invalid),/reconciliation/);
 await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
 assert.equal((await createCanonicalSession(b.db,"b").registerReport(day,day))[0].difference,-100);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("register counts exchange credit and deposit cash exactly once across shifts",async()=>{
 const {sqlite,db}=await fixture();try{
 sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Retail','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
 const s=createCanonicalSession(db,"b"),day=profitTestDay(new Date()),id=await s.inventory.create("b",{sku:"P",name:"Product",category:"Retail",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:8,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:5000,quantityScale:1}]});
 const line={productId:id,optionId:"piece",inputUnits:1,expectedPriceCentavos:5000,mode:"quantity" as const};
 const shift=await s.openRegister(20000);
 const first=await s.checkout({requestId:"original-reg",tenderCentavos:10000,lines:[line]});
 const exchange={requestId:"exchange-reg",tenderCentavos:0,lines:[line],settlement:{kind:"exchange" as const,expectedRefundCentavos:5000,refund:{saleId:first.id,reason:"Exchange",lines:[{lineNo:1,restock:true}]}}};
 await s.checkout(exchange);assert.equal((await s.checkout(exchange)).replayed,true);assert.equal((await s.register())?.expected,25000);
 await s.checkout({requestId:"deposit-reg",tenderCentavos:20000,lines:[line],settlement:{kind:"deposit",label:"Container",quantity:1,unitCentavos:15000}});
 assert.equal((await s.register())?.expected,45000);
 const issue=(await s.depositBalances())[0];await s.returnDeposit({requestId:"return-reg",depositId:issue.id,quantity:1});
 await s.addExpense({day,category:"Utilities",description:"Test",amountCentavos:2000});assert.equal((await s.register())?.expected,30000);
 await s.moveCash(shift,"out",2000,"Expense from till");await s.closeRegister(shift,28000,"",28000);
 await s.openRegister(10000);await s.checkout({requestId:"second-shift",tenderCentavos:5000,lines:[line]});
 const report=await s.registerReport(day,day),t=summarizeRegisters(report);
 assert.deepEqual(t,{sales:20000,refunds:5000,deposits:15000,returns:15000,added:0,withdrawn:2000,closed:1,open:1,difference:0});
 const backup=await snapshotBackup(db,async()=>"");assert.equal(backup.schemaVersion,35);assert.equal(backup.register?.sessions.length,2);assert.equal(backup.profit?.expenses.length,1);
 }finally{sqlite.close();}
});

test("stocktake preserves batch identity and serial constraints across backup restore",async()=>{
 const a=await fixture(),b=await fixture();try{
 a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
 const s=createCanonicalSession(a.db,"b");
 const draft={sku:"W",name:"Water",category:"Grocery",subcategory:"",imageUri:null,stockUnit:"piece" as const,openingStock:2,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece" as const,stockPerOption:1,priceCentavos:1500,quantityScale:1}]};
 const id=await s.inventory.create("b",draft);
 await s.inventory.enableBatches("b",id);await s.inventory.receiveBatch("b",id,5,"B1","2099-12-31","delivery");
 const serialId=await s.inventory.create("b",{...draft,sku:"DEVICE",name:"Device"});
 await s.inventory.enrollSerials("b",serialId,["A","B"],365);
 const snap=await s.stocktakeSnapshot();
 const row={productId:id,lotId:1,unit:"piece" as const,expected:2,counted:0};
 await assert.rejects(s.inventory.reconcileStock("b",snap.revision,[{...row,counted:3}],"Count"),/unknown batch identity/);
 await assert.rejects(s.inventory.reconcileStock("b",snap.revision,[{productId:serialId,unit:"piece",expected:2,counted:1}],"Count"),/different inventory workflow/);
 await assert.rejects(s.inventory.reconcileStock("b",snap.revision,[{productId:id,unit:"piece",expected:7,counted:6}],"Count"),/each batch/);
 const result=await s.inventory.reconcileStock("b",snap.revision,[row,{...row,lotId:2,expected:5,counted:8}],"Count");
 assert.equal(result.changed,2);
 const p=(await s.catalog()).find(p=>p.id===id)!;
 assert.equal(p.stockQuantity,8);assert.deepEqual(p.lots?.map(l=>l.quantity),[0,5,3]);
 assert.equal(p.lots?.[2].batch_number,"B1");assert.equal(p.lots?.[2].expiry_date,"2099-12-31");
 const backup=await snapshotBackup(a.db,async()=>"");
 await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
 const restored=await createCanonicalSession(b.db,"b").catalog();
 assert.equal(restored.find(p=>p.id===id)?.stockQuantity,8);
 assert.deepEqual(restored.find(p=>p.id===serialId)?.serialTracking?.available,["A","B"]);
 }finally{a.sqlite.close();b.sqlite.close();}
});

test("held drafts are backed up and restored, including resumed edits and checkout recovery",async()=>{
 const a=await fixture(),b=await fixture();try{
 a.sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency,operational_engine) VALUES('b','Store','general-retail','PHP','universal'); INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES('b',1,'product-grid','{\"mode\":\"light\",\"preset\":\"forest\"}')");
 const s=createCanonicalSession(a.db,"b");
 await s.inventory.create("b",{sku:"W",name:"Water",category:"Grocery",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:10,lowStock:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1}]});
 const product=(await s.catalog())[0];await s.hold(checkoutLines(appendCanonicalLine([],product,"piece",1)),1500);
 const [held]=await s.heldOrders();await s.resumeHeld(held.id);
 const edited=checkoutLines(appendCanonicalLine([],product,"piece",2));await s.hold(edited,3000,held.id);
 const backup=await snapshotBackup(a.db,async()=>"");assert.equal(backup.schemaVersion,36);
 assert.equal(backup.heldOrders?.length,1);
 await b.db.execAsync("BEGIN IMMEDIATE");await replaceBusinessRecords(b.db,backup,null,new Map());await b.db.execAsync("COMMIT");
 const restored=createCanonicalSession(b.db,"b");assert.equal((await restored.heldOrders())[0].totalCentavos,3000);
 const request={requestId:"held-recovery",tenderCentavos:3000,lines:edited,heldOrderId:held.id};
 await restored.prepare(request);await restored.resolve(request.requestId,true);
 assert.equal((await restored.heldOrders()).length,1);
 await restored.prepare(request);await restored.checkout(request);
 const reopened=createCanonicalSession(b.db,"b");assert.equal((await reopened.heldOrders()).length,1);
 assert.equal((await reopened.checkout(request)).replayed,true);await reopened.resolve(request.requestId);
 assert.equal((await reopened.heldOrders()).length,0);assert.equal((await reopened.catalog())[0].stockQuantity,8);
 }finally{a.sqlite.close();b.sqlite.close();}
});
