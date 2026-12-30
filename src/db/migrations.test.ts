import {recoverPersistedCheckout} from "./historical-checkout-completion";
import {activateAgriVetCutover} from "./agrivet-cutover";
import {readLegacyPending,resolveLegacyPending} from "./legacy-checkout-recovery";
import type {Product} from "../types";
import {readSalesPage,readActivityPage,readHistoryDashboard,exportSalesRows,readActivityKinds,EMPTY_HISTORY_FILTER} from "./history-query";
import {readCheckoutFeedback,writeCheckoutFeedback} from "./checkout-feedback-core";
import {readQuickAccess,setQuickFavorite} from "./quick-access-core";
import type {CheckoutDatabase} from "./universal-checkout";
import {UNIVERSAL_TABLES,assertUniversalTablesEmpty} from "./universal-schema";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import test from "node:test";
import { migrateDatabase, LEGACY_BUSINESS_ID, SCHEMA_VERSION, type MigrationDatabase } from "./migrations";

function fixture() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON");
  const db: MigrationDatabase = {
    async execAsync(sql) { sqlite.exec(sql); },
    async getAllAsync<T>(sql: string) { return sqlite.prepare(sql).all() as unknown as T[]; },
    async getFirstAsync<T>(sql: string) { return (sqlite.prepare(sql).get() ?? null) as T | null; },
    async runAsync(sql, params) { return sqlite.prepare(sql).run(...params); },
  };
  return { sqlite, db };
}
function legacy(sqlite: DatabaseSync) {
  sqlite.exec(`
    CREATE TABLE products(id INTEGER PRIMARY KEY AUTOINCREMENT,sku TEXT UNIQUE NOT NULL,name TEXT NOT NULL,category TEXT NOT NULL,subcategory TEXT NOT NULL,price_per_kg REAL NOT NULL CHECK(price_per_kg>=0),stock_qty REAL NOT NULL DEFAULT 0 CHECK(stock_qty>=0),low_stock_threshold REAL NOT NULL DEFAULT 10,image_uri TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP,updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE sales(id INTEGER PRIMARY KEY AUTOINCREMENT,invoice_no TEXT UNIQUE NOT NULL,subtotal REAL NOT NULL,total_amount REAL NOT NULL,amount_tendered REAL NOT NULL,change_amount REAL NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE sale_items(id INTEGER PRIMARY KEY AUTOINCREMENT,sale_id INTEGER NOT NULL REFERENCES sales(id),product_id INTEGER NOT NULL REFERENCES products(id),product_name TEXT NOT NULL,sale_mode TEXT NOT NULL,quantity_kg REAL NOT NULL,unit_price REAL NOT NULL,line_total REAL NOT NULL);
    CREATE TABLE audit_logs(id INTEGER PRIMARY KEY AUTOINCREMENT,timestamp TEXT DEFAULT CURRENT_TIMESTAMP,action_type TEXT NOT NULL,product_id INTEGER,product_name TEXT NOT NULL,reference_no TEXT,old_value TEXT,new_value TEXT,delta_display TEXT,details TEXT NOT NULL);
    INSERT INTO products(id,sku,name,category,subcategory,price_per_kg,stock_qty,image_uri) VALUES(7,'A','Feed','Cat Food','Adult',130,12.5,'file:///legacy/photo.jpg');
    INSERT INTO sales(id,invoice_no,subtotal,total_amount,amount_tendered,change_amount) VALUES(11,'AV-1',130,130,150,20);
    INSERT INTO sale_items(id,sale_id,product_id,product_name,sale_mode,quantity_kg,unit_price,line_total) VALUES(17,11,7,'Feed','KILO',1,130,130);
    INSERT INTO audit_logs(id,action_type,product_id,product_name,reference_no,details) VALUES(19,'SALE',7,'Feed','AV-1','Legacy record');
  `);
}

test("fresh database is empty, unconfigured, versioned and not reseeded", async () => {
  const { sqlite, db } = fixture();
  try {
    const noSnapshot = async () => { throw new Error("Unexpected snapshot"); };
    await migrateDatabase(db, noSnapshot);
    await migrateDatabase(db, noSnapshot);
    for (const table of ["products","sales","sale_items","audit_logs","business_profiles","business_settings","business_categories",...UNIVERSAL_TABLES]) {
      assert.equal(sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n, 0);
    }
    assert.equal(sqlite.prepare("PRAGMA user_version").get()?.user_version, SCHEMA_VERSION);
    assert.throws(() => sqlite.exec("INSERT INTO sales(invoice_no,subtotal,total_amount,amount_tendered,change_amount) VALUES('x',1,1,1,0)"), /Business profile required/);
  } finally { sqlite.close(); }
});

test("legacy migration preserves records, values and references; remains idempotent", async () => {
  const { sqlite, db } = fixture();
  try {
    legacy(sqlite);
    let snapshots = 0;
    await migrateDatabase(db, async () => { snapshots++; assert.equal(sqlite.prepare("PRAGMA user_version").get()?.user_version, 0); });
    await migrateDatabase(db, async () => { snapshots++; });
    assert.equal(snapshots, 1);
    const product = sqlite.prepare("SELECT * FROM products WHERE id=7").get()!;
    assert.equal(product.stock_qty, 12.5);
    assert.equal(product.price_per_kg, 130);
    assert.equal(product.image_uri, "file:///legacy/photo.jpg");
    assert.equal(product.sack_price, 6500);
    const sale = sqlite.prepare("SELECT * FROM sales WHERE id=11").get()!;
    assert.equal(sale.invoice_no, "AV-1");
    assert.equal(sale.total_amount, 130);
    const item = sqlite.prepare("SELECT * FROM sale_items WHERE id=17").get()!;
    assert.equal(item.sale_id, 11);
    assert.equal(item.product_id, 7);
    assert.equal(item.line_total, 130);
    assert.equal(sqlite.prepare("SELECT details FROM audit_logs WHERE id=19").get()?.details, "Legacy record");
    for (const table of ["products","sales","sale_items","audit_logs"]) {
      assert.equal(sqlite.prepare(`SELECT business_id FROM ${table}`).get()?.business_id, LEGACY_BUSINESS_ID);
    }
    assert.equal(sqlite.prepare("SELECT template_id FROM business_profiles").get()?.template_id, "agrivet");
    assert.equal(sqlite.prepare("SELECT layout_id FROM business_settings").get()?.layout_id, "product-grid");
    assert.throws(() => sqlite.exec("UPDATE business_profiles SET currency='USD'"), /immutable|CHECK constraint/);
    // Existing repository INSERTs remain compatible until Phase 2C.
    sqlite.exec("INSERT INTO sales(invoice_no,subtotal,total_amount,amount_tendered,change_amount) VALUES('AV-2',1,1,1,0)");
    assert.equal(sqlite.prepare("SELECT business_id FROM sales WHERE invoice_no='AV-2'").get()?.business_id, LEGACY_BUSINESS_ID);
    assert.equal(sqlite.prepare("PRAGMA foreign_key_check").all().length, 0);
  } finally { sqlite.close(); }
});

test("existing independent sack price, including zero, is preserved", async () => {
  const { sqlite, db } = fixture();
  try {
    legacy(sqlite);
    sqlite.exec("ALTER TABLE products ADD COLUMN sack_kg REAL NOT NULL DEFAULT 20; ALTER TABLE products ADD COLUMN sack_price REAL NOT NULL DEFAULT 0;");
    await migrateDatabase(db, async () => {});
    assert.equal(sqlite.prepare("SELECT sack_price FROM products").get()?.sack_price, 0);
    assert.equal(sqlite.prepare("SELECT sack_kg FROM products").get()?.sack_kg, 20);
  } finally { sqlite.close(); }
});

test("snapshot failure leaves legacy database untouched", async () => {
  const { sqlite, db } = fixture();
  try {
    legacy(sqlite);
    await assert.rejects(migrateDatabase(db, async () => { throw new Error("No disk space"); }), /No disk space/);
    assert.equal(sqlite.prepare("PRAGMA user_version").get()?.user_version, 0);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM products").get()?.n, 1);
    assert.equal(sqlite.prepare("SELECT name FROM sqlite_master WHERE name='business_profiles'").get(), undefined);
  } finally { sqlite.close(); }
});

test("schema failure rolls back all changes and permits retry", async () => {
  const { sqlite, db } = fixture();
  try {
    legacy(sqlite);
    const failing: MigrationDatabase = { ...db, async execAsync(sql) {
      if (sql.includes("CREATE TABLE business_profiles")) throw new Error("Injected migration failure");
      await db.execAsync(sql);
    }};
    await assert.rejects(migrateDatabase(failing, async () => {}), /Injected migration failure/);
    assert.equal(sqlite.prepare("PRAGMA user_version").get()?.user_version, 0);
    assert.equal(sqlite.prepare("PRAGMA table_info(products)").all().some(c => c.name === "sack_price"), false);
    await migrateDatabase(db, async () => {});
    assert.equal(sqlite.prepare("PRAGMA user_version").get()?.user_version, SCHEMA_VERSION);
  } finally { sqlite.close(); }
});

test("ownership triggers reject cross-business sale items and ownership changes", async () => {
  const { sqlite, db } = fixture();
  try {
    legacy(sqlite);
    await migrateDatabase(db, async () => {});
    sqlite.exec("INSERT INTO business_profiles(id,name,template_id,currency) VALUES('other','Other','agrivet','PHP')");
    sqlite.exec("INSERT INTO sales(business_id,invoice_no,subtotal,total_amount,amount_tendered,change_amount) VALUES('other','OTHER-1',1,1,1,0)");
    const saleId = sqlite.prepare("SELECT id FROM sales WHERE invoice_no='OTHER-1'").get()?.id;
    assert.throws(() => sqlite.prepare("INSERT INTO sale_items(business_id,sale_id,product_id,product_name,sale_mode,quantity_kg,unit_price,line_total) VALUES('other',?,7,'Feed','KILO',1,1,1)").run(saleId as number), /business mismatch/);
    assert.throws(() => sqlite.exec("UPDATE products SET business_id='other' WHERE id=7"), /ownership cannot change/);
  } finally { sqlite.close(); }
});

test("version 1 upgrade adds categories without rewriting existing products",async()=>{
 const {sqlite,db}=fixture();
 try{
  legacy(sqlite);await migrateDatabase(db,async()=>{});
  sqlite.exec("DROP TABLE catalog_activity; DROP TABLE legacy_checkout_receipts; DROP TABLE checkout_feedback; DROP TABLE pos_favorites; DROP TABLE pending_checkouts");
  for(const table of [...UNIVERSAL_TABLES].reverse())sqlite.exec("DROP TABLE "+table);
  sqlite.exec("DROP TABLE business_categories; PRAGMA user_version=1; UPDATE products SET category='Custom feed' WHERE id=7");
  let snapshots=0;await migrateDatabase(db,async()=>{snapshots++;});
  assert.equal(snapshots,1);
  assert.equal(sqlite.prepare("SELECT category FROM products WHERE id=7").get()?.category,"Custom feed");
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM business_categories WHERE name='Custom feed'").get()?.n,1);
  assert.equal(sqlite.prepare("PRAGMA user_version").get()?.user_version,SCHEMA_VERSION);
 }finally{sqlite.close();}
});

test("version 2 upgrade preserves high precision legacy values and creates empty canonical tables",async()=>{
 const {sqlite,db}=fixture();
 try{
  legacy(sqlite);await migrateDatabase(db,async()=>{});
  sqlite.exec("DROP TABLE catalog_activity; DROP TABLE legacy_checkout_receipts; DROP TABLE checkout_feedback; DROP TABLE pos_favorites; DROP TABLE pending_checkouts");
  for(const table of [...UNIVERSAL_TABLES].reverse())sqlite.exec("DROP TABLE "+table);
  sqlite.exec("PRAGMA user_version=2; UPDATE products SET stock_qty=12.34567,price_per_kg=130.1234 WHERE id=7");
  let snapshots=0;await migrateDatabase(db,async()=>{snapshots++;});
  assert.equal(snapshots,1);
  assert.equal(sqlite.prepare("SELECT stock_qty FROM products WHERE id=7").get()?.stock_qty,12.34567);
  assert.equal(sqlite.prepare("SELECT price_per_kg FROM products WHERE id=7").get()?.price_per_kg,130.1234);
  await assertUniversalTablesEmpty(db);
  assert.equal(sqlite.prepare("PRAGMA user_version").get()?.user_version,SCHEMA_VERSION);
 }finally{sqlite.close();}
});
test("canonical schema enforces scoped ownership, integer stock and unique checkout request",async()=>{
 const {sqlite,db}=fixture();
 try{
  legacy(sqlite);await migrateDatabase(db,async()=>{});
  sqlite.exec("INSERT INTO universal_products(business_id,id,sku,name,category,stock_unit,stock_units,low_stock_units) VALUES('legacy-agrivet',7,'A','Feed','Cat Food','gram',12500,1000)");
  assert.throws(()=>sqlite.exec("UPDATE universal_products SET stock_units=1.5"),/CHECK constraint/);
  assert.throws(()=>sqlite.exec("INSERT INTO selling_options VALUES('legacy-agrivet',7,'pc','Piece','piece',1,1500,1)"),/FOREIGN KEY/);
  sqlite.exec("INSERT INTO universal_sales(business_id,id,request_id,invoice_no,total_centavos,tender_centavos,change_centavos) VALUES('legacy-agrivet',1,'req-1','INV-1',100,200,100)");
  assert.throws(()=>sqlite.exec("INSERT INTO universal_sales(business_id,id,request_id,invoice_no,total_centavos,tender_centavos,change_centavos) VALUES('legacy-agrivet',2,'req-1','INV-2',100,200,100)"),/UNIQUE/);
  await assert.rejects(assertUniversalTablesEmpty(db),/Universal POS data exists/);
 }finally{sqlite.close();}
});

test("engine selection defaults to legacy and protects historical records after explicit cutover",async()=>{
 const {sqlite,db}=fixture();try{
  legacy(sqlite);await migrateDatabase(db,async()=>{});
  assert.equal(sqlite.prepare("SELECT operational_engine FROM business_profiles").get()?.operational_engine,"legacy");
  sqlite.exec("UPDATE products SET stock_qty=10 WHERE id=7");
  sqlite.exec("UPDATE business_profiles SET operational_engine='universal'");
  assert.throws(()=>sqlite.exec("UPDATE products SET stock_qty=9 WHERE id=7"),/read-only/);
  assert.throws(()=>sqlite.exec("DELETE FROM sale_items WHERE id=17"),/read-only/);
  assert.throws(()=>sqlite.exec("INSERT INTO sales(invoice_no,subtotal,total_amount,amount_tendered,change_amount) VALUES('new',1,1,1,0)"),/read-only/);
  assert.equal(sqlite.prepare("SELECT stock_qty FROM products WHERE id=7").get()?.stock_qty,10);
 }finally{sqlite.close();}
});

test("schema 9 upgrade adds business-local favorites; recents use committed sales and active catalog",async()=>{
 const {sqlite,db}=fixture();
 const access:CheckoutDatabase={...db,async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;}};
 try{
  legacy(sqlite);await migrateDatabase(db,async()=>{});
  sqlite.exec("DROP TABLE pos_favorites; PRAGMA user_version=9");
  let snapshots=0;await migrateDatabase(db,async()=>{snapshots++;});assert.equal(snapshots,1);
  assert.equal(sqlite.prepare("PRAGMA user_version").get()?.user_version,SCHEMA_VERSION);
  assert.deepEqual(await readQuickAccess(access,LEGACY_BUSINESS_ID),{favorites:[],recent:[7]});
  assert.deepEqual(await setQuickFavorite(access,LEGACY_BUSINESS_ID,7,true),[7]);
  assert.deepEqual(await setQuickFavorite(access,LEGACY_BUSINESS_ID,7,true),[7]);
  await assert.rejects(setQuickFavorite(access,LEGACY_BUSINESS_ID,999,true),/unavailable/);
  await assert.rejects(readQuickAccess(access,"wrong"),/changed/);
  assert.deepEqual(await setQuickFavorite(access,LEGACY_BUSINESS_ID,7,false),[]);
  await setQuickFavorite(access,LEGACY_BUSINESS_ID,7,true);
  sqlite.exec("INSERT INTO universal_products(business_id,id,sku,name,category,stock_unit,stock_units,low_stock_units) VALUES('legacy-agrivet',7,'A','Feed','Cat Food','gram',12500,1000); UPDATE business_profiles SET operational_engine='universal'");
  assert.deepEqual(await readQuickAccess(access,LEGACY_BUSINESS_ID),{favorites:[],recent:[]});
  await setQuickFavorite(access,LEGACY_BUSINESS_ID,7,true);
  sqlite.exec("INSERT INTO universal_sales(business_id,id,request_id,invoice_no,total_centavos,tender_centavos,change_centavos) VALUES('legacy-agrivet',1,'req','INV',100,100,0); INSERT INTO universal_sale_items(business_id,sale_id,line_no,product_id,product_name,option_label,stock_unit,stock_units,price_centavos,line_total_centavos) VALUES('legacy-agrivet',1,1,7,'Feed','Kilo','gram',1000,100,100)");
  assert.deepEqual(await readQuickAccess(access,LEGACY_BUSINESS_ID),{favorites:[7],recent:[7]});
  sqlite.exec("UPDATE universal_products SET archived=1 WHERE id=7");
  assert.deepEqual(await readQuickAccess(access,LEGACY_BUSINESS_ID),{favorites:[],recent:[]});
 }finally{sqlite.close();}
});

test("feedback settings upgrade from schema 10 and persist only within the active business",async()=>{
 const {sqlite,db}=fixture();
 const access:CheckoutDatabase={...db,async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;}};
 try{
  legacy(sqlite);await migrateDatabase(db,async()=>{});
  sqlite.exec("DROP TABLE checkout_feedback; PRAGMA user_version=10");
  let snapshots=0;await migrateDatabase(db,async()=>{snapshots++;});assert.equal(snapshots,1);
  assert.deepEqual(await readCheckoutFeedback(access,LEGACY_BUSINESS_ID),{sound:false,vibration:false});
  await writeCheckoutFeedback(access,LEGACY_BUSINESS_ID,{sound:true,vibration:false});
  assert.deepEqual(await readCheckoutFeedback(access,LEGACY_BUSINESS_ID),{sound:true,vibration:false});
  await assert.rejects(writeCheckoutFeedback(access,"wrong",{sound:true,vibration:true}),/changed/);
  await writeCheckoutFeedback(access,LEGACY_BUSINESS_ID,{sound:false,vibration:true});
  assert.deepEqual(await readCheckoutFeedback(access,LEGACY_BUSINESS_ID),{sound:false,vibration:true});
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM sales").get()?.n,1);
 }finally{sqlite.close();}
});

test("history pagination queries all matches but returns bounded rows, totals and complete exports",async()=>{
 const {sqlite,db}=fixture();
 const access:CheckoutDatabase={...db,async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;}};
 try{
  legacy(sqlite);await migrateDatabase(db,async()=>{});
  sqlite.exec("DROP INDEX idx_sales_business_date; PRAGMA user_version=11");
  let snapshots=0;await migrateDatabase(db,async()=>{snapshots++;});assert.equal(snapshots,1);
  const insert=sqlite.prepare("INSERT INTO sales(business_id,invoice_no,subtotal,total_amount,amount_tendered,change_amount,created_at) VALUES(?,?,?,?,?,?,?)");
  const line=sqlite.prepare("INSERT INTO sale_items(business_id,sale_id,product_id,product_name,category,sale_mode,quantity_kg,unit_price,line_total) VALUES(?,?,?,?,?,?,?,?,?)");
  for(let n=0;n<45;n++){
   const result=insert.run(LEGACY_BUSINESS_ID,"PAGE-"+n,10,10,10,0,"2026-06-01 12:00:00");
   line.run(LEGACY_BUSINESS_ID,result.lastInsertRowid,7,"Feed","Cat Food","KILO",1,10,10);
  }
  const filter={...EMPTY_HISTORY_FILTER,search:"PAGE-"};
  const first=await readSalesPage(access,LEGACY_BUSINESS_ID,filter,0,20),last=await readSalesPage(access,LEGACY_BUSINESS_ID,filter,99,20);
  assert.equal(first.count,45);assert.equal(first.rows.length,20);assert.equal(first.totalCentavos,45000);assert.equal(last.page,2);assert.equal(last.rows.length,5);assert.equal(first.rows[0].invoice_no,"PAGE-44");assert.equal(first.rows[0].items_summary,"Feed");
  assert.equal((await exportSalesRows(access,LEGACY_BUSINESS_ID,filter)).rows.length,45);
  assert.equal((await readSalesPage(access,LEGACY_BUSINESS_ID,{...filter,search:"Feed"},0,10)).count,46);
  assert.equal((await readSalesPage(access,LEGACY_BUSINESS_ID,{...filter,from:"2026-06-02"},0,20)).count,0);
  assert.equal((await readActivityPage(access,LEGACY_BUSINESS_ID,EMPTY_HISTORY_FILTER,0,20)).count,1);
  // node:sqlite returns null-prototype rows; compare their fields, not their prototype.
  assert.deepEqual((await readActivityKinds(access,LEGACY_BUSINESS_ID)).map(row=>({...row})),[{kind:"SALE",count:1}]);
  assert.equal((await readHistoryDashboard(access,LEGACY_BUSINESS_ID)).sales.length,8);
  await assert.rejects(readSalesPage(access,"wrong",filter,0,20),/changed/);
  sqlite.exec("UPDATE business_profiles SET operational_engine='universal'");
  sqlite.exec("INSERT INTO universal_sales(business_id,id,request_id,invoice_no,total_centavos,tender_centavos,change_centavos,created_at) VALUES('legacy-agrivet',11,'req-paged','CANONICAL-11',100,100,0,'2026-06-01 12:00:00')");
  const mixed=await readSalesPage(access,LEGACY_BUSINESS_ID,EMPTY_HISTORY_FILTER,0,30);assert.equal(mixed.count,47);
  assert.equal((await exportSalesRows(access,LEGACY_BUSINESS_ID,EMPTY_HISTORY_FILTER)).rows.filter(s=>s.id===11).length,2);
 }finally{sqlite.close();}
});

test("schema 12 adds catalog activity without inventing historical changes",async()=>{
 const {sqlite,db}=fixture();try{legacy(sqlite);await migrateDatabase(db,async()=>{});sqlite.exec("DROP TABLE catalog_activity; PRAGMA user_version=12");let snapshots=0;await migrateDatabase(db,async()=>{snapshots++;});assert.equal(snapshots,1);assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM catalog_activity").get()?.n,0);assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM sales").get()?.n,1);}finally{sqlite.close();}
});

test("legacy pending recovery survives migration and rejects cancellation after a receipt is saved",async()=>{
 const {sqlite,db}=fixture();
 const access:CheckoutDatabase={...db,async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;}};
 try{
  legacy(sqlite);await migrateDatabase(db,async()=>{});
  sqlite.exec("DROP TABLE legacy_checkout_receipts; PRAGMA user_version=13");
  let snapshots=0;await migrateDatabase(db,async()=>{snapshots++;});assert.equal(snapshots,1);
  // Match the plain object shape returned by Expo SQLite and JSON recovery.
  const product={...sqlite.prepare("SELECT * FROM products WHERE id=7").get()!} as unknown as Product;
  const p={requestId:"legacy-test",tender:150,lines:[{product,saleMode:"KILO" as const,quantityKg:1,unitPrice:130,lineTotal:130}]};
  sqlite.prepare("INSERT INTO pending_checkouts(business_id,request_id,request_json) VALUES(?,?,?)").run(LEGACY_BUSINESS_ID,p.requestId,JSON.stringify(p));
  assert.deepEqual(await readLegacyPending(access,LEGACY_BUSINESS_ID),p);
  await resolveLegacyPending(access,LEGACY_BUSINESS_ID,p.requestId,true);
  assert.equal(await readLegacyPending(access,LEGACY_BUSINESS_ID),null);
  sqlite.prepare("INSERT INTO pending_checkouts(business_id,request_id,request_json) VALUES(?,?,?)").run(LEGACY_BUSINESS_ID,p.requestId,JSON.stringify(p));
  sqlite.prepare("INSERT INTO legacy_checkout_receipts(business_id,request_id,invoice,request_json) VALUES(?,?,?,?)").run(LEGACY_BUSINESS_ID,p.requestId,"AV-1",JSON.stringify(p));
  await assert.rejects(resolveLegacyPending(access,LEGACY_BUSINESS_ID,p.requestId,true),/already saved/);
  await resolveLegacyPending(access,LEGACY_BUSINESS_ID,p.requestId,false);
  assert.equal(await readLegacyPending(access,LEGACY_BUSINESS_ID),null);
  assert.equal(sqlite.prepare("SELECT stock_qty FROM products WHERE id=7").get()?.stock_qty,12.5);
 }finally{sqlite.close();}
});

test("migration-only recovery completes a persisted sale once, acknowledges saved receipt, then cuts over",async()=>{
 const {sqlite,db}=fixture();
 const access:CheckoutDatabase={...db,async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;}};
 const id=LEGACY_BUSINESS_ID;
 try{
  legacy(sqlite);await migrateDatabase(db,async()=>{});
  const product={...sqlite.prepare("SELECT * FROM products WHERE id=7").get()!} as unknown as Product;
  const p={requestId:"recover-only",lines:[{product,saleMode:"KILO" as const,quantityKg:1,unitPrice:130,lineTotal:130}],tender:150};
  const persist=()=>sqlite.prepare("INSERT INTO pending_checkouts(business_id,request_id,request_json) VALUES(?,?,?)").run(id,p.requestId,JSON.stringify(p));
  const recover=async(requestId:string,action:"recover"|"cancel")=>{sqlite.exec("BEGIN IMMEDIATE");try{const result=await recoverPersistedCheckout(access,id,requestId,action);sqlite.exec("COMMIT");return result;}catch(e){sqlite.exec("ROLLBACK");throw e;}};
  await assert.rejects(recover(p.requestId,"recover"),/Pending checkout changed/);
  persist();
  await assert.rejects(recover("different","recover"),/Pending checkout changed/);
  await assert.rejects(activateAgriVetCutover(access,id,async()=>{},"UPGRADE POS"),/unconfirmed checkout/);
  const receipt=await recover(p.requestId,"recover");assert.ok(receipt);
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM sales").get()?.n,2);
  assert.equal(sqlite.prepare("SELECT stock_qty FROM products WHERE id=7").get()?.stock_qty,11.5);
  assert.equal(await readLegacyPending(access,id),null);
  // Simulate an older app which persisted the receipt but left its pending marker behind.
  persist();await assert.rejects(recover(p.requestId,"cancel"),/already saved/);
  assert.equal(await recover(p.requestId,"recover"),receipt);
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM sales").get()?.n,2);
  assert.equal(sqlite.prepare("SELECT stock_qty FROM products WHERE id=7").get()?.stock_qty,11.5);
  await activateAgriVetCutover(access,id,async()=>{},"UPGRADE POS");
  assert.equal(sqlite.prepare("SELECT operational_engine FROM business_profiles").get()?.operational_engine,"universal");
  assert.equal(sqlite.prepare("SELECT stock_units FROM universal_products WHERE id=7").get()?.stock_units,11500);
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM sales").get()?.n,2);
  await assert.rejects(recover(p.requestId,"recover"),/Legacy business unavailable/);
 }finally{sqlite.close();}
});
test("migration-only recovery rolls back a stale pending sale and cancels only unsaved requests",async()=>{
 const {sqlite,db}=fixture(),id=LEGACY_BUSINESS_ID;
 const access:CheckoutDatabase={...db,async getAllAsync<T>(sql:string,params:(string|number|null)[]=[]){return sqlite.prepare(sql).all(...params) as unknown as T[];},async getFirstAsync<T>(sql:string,params:(string|number|null)[]=[]){return (sqlite.prepare(sql).get(...params)??null) as T|null;}};
 try{
  legacy(sqlite);await migrateDatabase(db,async()=>{});
  const product={...sqlite.prepare("SELECT * FROM products WHERE id=7").get()!} as unknown as Product;
  const p={requestId:"unsaved",lines:[{product,saleMode:"KILO" as const,quantityKg:1,unitPrice:130,lineTotal:130}],tender:150};
  sqlite.prepare("INSERT INTO pending_checkouts(business_id,request_id,request_json) VALUES(?,?,?)").run(id,p.requestId,JSON.stringify(p));
  sqlite.exec("UPDATE products SET price_per_kg=140 WHERE id=7");
  sqlite.exec("BEGIN IMMEDIATE");try{await assert.rejects(recoverPersistedCheckout(access,id,p.requestId,"recover"),/pricing or selling options changed/);}finally{sqlite.exec("ROLLBACK");}
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM sales").get()?.n,1);
  assert.equal(sqlite.prepare("SELECT stock_qty FROM products WHERE id=7").get()?.stock_qty,12.5);
  assert.equal((await readLegacyPending(access,id))?.requestId,p.requestId);
  sqlite.exec("BEGIN IMMEDIATE");try{assert.equal(await recoverPersistedCheckout(access,id,p.requestId,"cancel"),null);sqlite.exec("COMMIT");}catch(e){sqlite.exec("ROLLBACK");throw e;}
  assert.equal(await readLegacyPending(access,id),null);
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM sales").get()?.n,1);
 }finally{sqlite.close();}
});
