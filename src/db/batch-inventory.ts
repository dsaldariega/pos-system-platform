import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
import {allocateStockLots} from "../domain/batch-allocation";
import {localDateKey,validDateKey} from "../features/pos/report-period";
export const BATCH_COLUMNS={
 batch_tracking:["business_id","product_id"],
 stock_lots:["business_id","product_id","id","batch_number","expiry_date","received_at","quantity"],
 lot_movements:["business_id","product_id","id","lot_id","kind","delta","reference","sale_id","line_no","created_at"]
} as const;
export type BatchTable=keyof typeof BATCH_COLUMNS;
export type BatchTables=Record<BatchTable,Row[]>;
export const batchNames=Object.keys(BATCH_COLUMNS) as BatchTable[];
export type LotRow={id:number;batch_number:string|null;expiry_date:string|null;received_at:string;quantity:number};
const natural=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const positive=(v:unknown):v is number=>natural(v)&&v>0;
export async function createBatchSchema(db:MigrationDatabase){
 await db.execAsync(`CREATE TABLE IF NOT EXISTS batch_tracking(
 business_id TEXT NOT NULL,product_id INTEGER NOT NULL,PRIMARY KEY(business_id,product_id),
 FOREIGN KEY(business_id,product_id) REFERENCES universal_products(business_id,id));
 CREATE TABLE IF NOT EXISTS stock_lots(
 business_id TEXT NOT NULL,product_id INTEGER NOT NULL,id INTEGER NOT NULL CHECK(id>0),
 batch_number TEXT,expiry_date TEXT,received_at TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(typeof(quantity)='integer' AND quantity BETWEEN 0 AND 9007199254740991),
 PRIMARY KEY(business_id,product_id,id),FOREIGN KEY(business_id,product_id) REFERENCES batch_tracking(business_id,product_id));
 CREATE TABLE IF NOT EXISTS lot_movements(
 business_id TEXT NOT NULL,product_id INTEGER NOT NULL,id INTEGER NOT NULL CHECK(id>0),lot_id INTEGER NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('baseline','restock','deduction','damage','sale')),
 delta INTEGER NOT NULL CHECK(typeof(delta)='integer' AND delta<>0 AND delta BETWEEN -9007199254740991 AND 9007199254740991),
 reference TEXT NOT NULL,sale_id INTEGER,line_no INTEGER,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(business_id,product_id,id),
 FOREIGN KEY(business_id,product_id,lot_id) REFERENCES stock_lots(business_id,product_id,id),
 FOREIGN KEY(business_id,sale_id,line_no) REFERENCES universal_sale_items(business_id,sale_id,line_no),
 CHECK((kind='sale' AND sale_id IS NOT NULL AND line_no IS NOT NULL) OR (kind<>'sale' AND sale_id IS NULL AND line_no IS NULL)),
 CHECK((kind IN ('baseline','restock') AND delta>0) OR (kind IN ('deduction','damage','sale') AND delta<0)));
 `);
}
export async function isBatchTracked(db:CheckoutDatabase,b:string,p:number){return !!await db.getFirstAsync("SELECT product_id FROM batch_tracking WHERE business_id=? AND product_id=?",[b,p]);}
export async function readLots(db:CheckoutDatabase,b:string,p:number){return db.getAllAsync<LotRow>("SELECT id,batch_number,expiry_date,received_at,quantity FROM stock_lots WHERE business_id=? AND product_id=? ORDER BY id",[b,p]);}
export async function assertLotBalance(db:CheckoutDatabase,b:string,p:number,expected:number){
 const rows=await readLots(db,b,p);
 let total=0;for(const l of rows){total+=l.quantity;if(!natural(total))throw Error("Invalid batch stock balance.");}
 if(total!==expected)throw Error("Batch stock does not reconcile with product stock.");
 return rows;
}
async function log(db:CheckoutDatabase,b:string,p:number,lot:number,kind:string,delta:number,reference:string,saleId:number|null=null,lineNo:number|null=null){
 const id=(await db.getFirstAsync<{id:number}>("SELECT COALESCE(MAX(id),0)+1 id FROM lot_movements WHERE business_id=? AND product_id=?",[b,p]))?.id??1;
 if(!positive(id))throw Error("Batch movement sequence exhausted.");
 await db.runAsync("INSERT INTO lot_movements(business_id,product_id,id,lot_id,kind,delta,reference,sale_id,line_no) VALUES(?,?,?,?,?,?,?,?,?)",[b,p,id,lot,kind,delta,reference,saleId,lineNo]);
}
export async function addLot(db:CheckoutDatabase,b:string,p:number,quantity:number,batch:string|null,expiry:string|null,kind:"baseline"|"restock",reference:string){
 if(!positive(quantity)||!reference.trim()||(expiry!==null&&!validDateKey(expiry)))throw Error("Invalid batch receipt.");
 if(kind==="restock"&&!batch?.trim())throw Error("Enter a batch number.");
 const id=(await db.getFirstAsync<{id:number}>("SELECT COALESCE(MAX(id),0)+1 id FROM stock_lots WHERE business_id=? AND product_id=?",[b,p]))?.id??1;
 if(!positive(id))throw Error("Batch sequence exhausted.");
 await db.runAsync("INSERT INTO stock_lots(business_id,product_id,id,batch_number,expiry_date,received_at,quantity) VALUES(?,?,?,?,?,?,?)",[b,p,id,batch?.trim()||null,expiry,new Date().toISOString(),quantity]);
 await log(db,b,p,id,kind,quantity,reference);return id;
}
export async function enableBatchTracking(db:CheckoutDatabase,b:string,p:number,stock:number){
 if(!natural(stock)||await isBatchTracked(db,b,p))throw Error("Batch tracking already enabled or invalid stock.");
 await db.runAsync("INSERT INTO batch_tracking(business_id,product_id) VALUES(?,?)",[b,p]);
 // No invented lot or expiry information for existing stock.
 if(stock)await addLot(db,b,p,stock,null,null,"baseline","Existing stock at batch enrollment");
 await assertLotBalance(db,b,p,stock);
}
export async function deductLot(db:CheckoutDatabase,b:string,p:number,lotId:number,quantity:number,kind:"deduction"|"damage"|"sale",reference:string,saleId:number|null=null,lineNo:number|null=null){
 const lot=await db.getFirstAsync<LotRow>("SELECT id,quantity FROM stock_lots WHERE business_id=? AND product_id=? AND id=?",[b,p,lotId]);
 if(!lot||!positive(quantity)||lot.quantity<quantity||!reference.trim())throw Error("Insufficient batch stock.");
 await db.runAsync("UPDATE stock_lots SET quantity=? WHERE business_id=? AND product_id=? AND id=?",[lot.quantity-quantity,b,p,lotId]);
 await log(db,b,p,lotId,kind,-quantity,reference,saleId,lineNo);
}
export async function allocateTrackedSale(db:CheckoutDatabase,b:string,p:number,quantity:number,before:number,invoice:string,saleId:number,lineNo:number,today=localDateKey(new Date())){
 if(!await isBatchTracked(db,b,p))return;
 const lots=await assertLotBalance(db,b,p,before);
 const allocation=allocateStockLots(lots.map(l=>({id:String(l.id),quantity:l.quantity,expiryDate:l.expiry_date,receivedAt:l.received_at})),quantity,today);
 for(const a of allocation)await deductLot(db,b,p,Number(a.lotId),a.quantity,"sale",invoice,saleId,lineNo);
 await assertLotBalance(db,b,p,before-quantity);
}
export async function readBatchTables(db:CheckoutDatabase,b:string):Promise<BatchTables>{
 const t={} as BatchTables;for(const name of batchNames)t[name]=await db.getAllAsync<Row>("SELECT "+BATCH_COLUMNS[name].join(",")+" FROM "+name+" WHERE business_id=?",[b]);return t;
}
export function validateBatchTables(input:unknown,b:string,products:readonly Row[],saleItems:readonly Row[]):BatchTables{
 if(!input||typeof input!=="object")throw Error("Missing batch tables.");
 const t=input as BatchTables;
 for(const name of batchNames){const cols=BATCH_COLUMNS[name];if(!Array.isArray(t[name]))throw Error("Missing batch table: "+name);for(const row of t[name])if(!row||typeof row!=="object"||Object.keys(row).length!==cols.length||!cols.every(k=>Object.prototype.hasOwnProperty.call(row,k))||row.business_id!==b)throw Error("Invalid batch row.");}
 const productsById=new Map(products.map(p=>[p.id,p])),tracked=new Set<number>(),lots=new Map<string,Row>(),balances=new Map<string,number>(),totals=new Map<number,number>(),movementIds=new Set<string>(),saleTotals=new Map<string,number>();
 const saleKey=(s:unknown,l:unknown)=>JSON.stringify([s,l]),lotKey=(p:unknown,l:unknown)=>JSON.stringify([p,l]);
 const sales=new Map(saleItems.map(s=>[saleKey(s.sale_id,s.line_no),s]));
 for(const row of t.batch_tracking){if(!positive(row.product_id)||!productsById.has(row.product_id)||tracked.has(row.product_id))throw Error("Invalid tracked product.");tracked.add(row.product_id);}
 for(const l of t.stock_lots){const key=lotKey(l.product_id,l.id);if(!positive(l.product_id)||!tracked.has(l.product_id)||!positive(l.id)||lots.has(key)||!natural(l.quantity)||!(l.batch_number===null||typeof l.batch_number==="string"&&!!l.batch_number.trim())||!(l.expiry_date===null||typeof l.expiry_date==="string"&&validDateKey(l.expiry_date))||typeof l.received_at!=="string"||!Number.isFinite(Date.parse(l.received_at)))throw Error("Invalid stock lot.");
 lots.set(key,l);const n=(totals.get(l.product_id)??0)+l.quantity;if(!natural(n))throw Error("Batch stock overflow.");totals.set(l.product_id,n);}
 for(const m of [...t.lot_movements].sort((a,b)=>Number(a.id)-Number(b.id))){
 const key=lotKey(m.product_id,m.lot_id),mk=lotKey(m.product_id,m.id),delta=m.delta;
 if(!lots.has(key)||!positive(m.id)||movementIds.has(mk)||typeof delta!=="number"||!Number.isSafeInteger(delta)||!delta||typeof m.reference!=="string"||!m.reference.trim()||typeof m.created_at!=="string"||!m.created_at.trim())throw Error("Invalid batch movement.");
 const kind=String(m.kind);if(!["baseline","restock","deduction","damage","sale"].includes(kind)||((kind==="baseline"||kind==="restock")?delta<0:delta>0))throw Error("Invalid batch movement direction.");
 const previous=balances.get(key)??0,next=previous+delta;if(!natural(next)||((kind==="baseline"||kind==="restock")&&balances.has(key)))throw Error("Invalid batch movement balance.");
 if(kind==="sale"){const sk=saleKey(m.sale_id,m.line_no),sale=sales.get(sk);if(!sale||sale.product_id!==m.product_id)throw Error("Invalid batch sale relationship.");const n=(saleTotals.get(sk)??0)-delta;if(!natural(n))throw Error("Batch sale overflow.");saleTotals.set(sk,n);}
 else if(m.sale_id!==null||m.line_no!==null)throw Error("Invalid batch reference.");
 movementIds.add(mk);balances.set(key,next);
 }
 for(const [key,l] of lots)if(!balances.has(key)||balances.get(key)!==l.quantity)throw Error("Batch movement reconciliation failed.");
 for(const p of tracked)if((totals.get(p)??0)!==productsById.get(p)?.stock_units)throw Error("Batch product reconciliation failed.");
 for(const [key,n] of saleTotals)if(n!==sales.get(key)?.stock_units)throw Error("Batch sale quantity mismatch.");
 return t;
}
export async function insertBatchTables(db:CheckoutDatabase,t:BatchTables){for(const name of batchNames){const cols=BATCH_COLUMNS[name];for(const row of t[name])await db.runAsync("INSERT INTO "+name+"("+cols.join(",")+") VALUES("+cols.map(()=>"?").join(",")+")",cols.map(k=>row[k]));}}
export async function deleteBatchTables(db:CheckoutDatabase,b:string){for(const name of [...batchNames].reverse())await db.runAsync("DELETE FROM "+name+" WHERE business_id=?",[b]);}
