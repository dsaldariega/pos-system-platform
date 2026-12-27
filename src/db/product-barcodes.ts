import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
export const BARCODE_COLUMNS=["business_id","product_id","code"] as const;
export function normalizeBarcodes(values:readonly string[]):string[]{
 if(!Array.isArray(values)||values.length>20)throw Error("Use at most 20 barcodes per product.");
 const seen=new Set<string>(),codes:string[]=[];
 for(const value of values){
  if(typeof value!=="string")throw Error("Invalid barcode.");
  const code=value.trim(),key=code.toLowerCase();
  if(!code||code.length>128||!/^[!-~]+$/.test(code)||seen.has(key))throw Error("Barcodes must be distinct printable ASCII codes without spaces (1–128 characters).");
  seen.add(key);codes.push(code);
 }
 return codes;
}
export async function createBarcodeSchema(db:MigrationDatabase){
 await db.execAsync(`CREATE TABLE IF NOT EXISTS product_barcodes(business_id TEXT NOT NULL,product_id INTEGER NOT NULL,code TEXT NOT NULL COLLATE NOCASE CHECK(length(code) BETWEEN 1 AND 128 AND code NOT GLOB '*[^!-~]*'),PRIMARY KEY(business_id,code),FOREIGN KEY(business_id,product_id) REFERENCES universal_products(business_id,id));
 CREATE INDEX IF NOT EXISTS idx_product_barcodes_product ON product_barcodes(business_id,product_id);
 CREATE TRIGGER IF NOT EXISTS barcode_guard_insert BEFORE INSERT ON product_barcodes WHEN EXISTS(SELECT 1 FROM universal_products p WHERE p.business_id=NEW.business_id AND p.id<>NEW.product_id AND trim(p.sku)=NEW.code COLLATE NOCASE) BEGIN SELECT RAISE(ABORT,'Barcode conflicts with another product SKU'); END;
 CREATE TRIGGER IF NOT EXISTS barcode_guard_update BEFORE UPDATE ON product_barcodes WHEN EXISTS(SELECT 1 FROM universal_products p WHERE p.business_id=NEW.business_id AND p.id<>NEW.product_id AND trim(p.sku)=NEW.code COLLATE NOCASE) BEGIN SELECT RAISE(ABORT,'Barcode conflicts with another product SKU'); END;
 CREATE TRIGGER IF NOT EXISTS sku_barcode_guard_insert BEFORE INSERT ON universal_products WHEN EXISTS(SELECT 1 FROM product_barcodes b WHERE b.business_id=NEW.business_id AND b.product_id<>NEW.id AND b.code=trim(NEW.sku) COLLATE NOCASE) BEGIN SELECT RAISE(ABORT,'SKU conflicts with another product barcode'); END;
 CREATE TRIGGER IF NOT EXISTS sku_barcode_guard_update BEFORE UPDATE OF sku ON universal_products WHEN EXISTS(SELECT 1 FROM product_barcodes b WHERE b.business_id=NEW.business_id AND b.product_id<>NEW.id AND b.code=trim(NEW.sku) COLLATE NOCASE) BEGIN SELECT RAISE(ABORT,'SKU conflicts with another product barcode'); END;`);
}
export async function readProductBarcodes(db:CheckoutDatabase,b:string,p:number){return (await db.getAllAsync<{code:string}>("SELECT code FROM product_barcodes WHERE business_id=? AND product_id=? ORDER BY code COLLATE NOCASE",[b,p])).map(r=>r.code);}
export async function replaceProductBarcodes(db:CheckoutDatabase,b:string,p:number,input:readonly string[]){
 const codes=normalizeBarcodes(input);
 for(const code of codes){
  if(await db.getFirstAsync("SELECT product_id FROM product_barcodes WHERE business_id=? AND code=? COLLATE NOCASE AND product_id<>?",[b,code,p]))throw Error("Barcode already belongs to another product: "+code);
  if(await db.getFirstAsync("SELECT id FROM universal_products WHERE business_id=? AND trim(sku)=? COLLATE NOCASE AND id<>?",[b,code,p]))throw Error("Barcode conflicts with another product SKU: "+code);
 }
 await db.runAsync("DELETE FROM product_barcodes WHERE business_id=? AND product_id=?",[b,p]);
 for(const code of codes)await db.runAsync("INSERT INTO product_barcodes(business_id,product_id,code) VALUES(?,?,?)",[b,p,code]);
}
export async function readBarcodeRows(db:CheckoutDatabase,b:string){return db.getAllAsync<Row>("SELECT "+BARCODE_COLUMNS.join(",")+" FROM product_barcodes WHERE business_id=? ORDER BY product_id,code",[b]);}
export function validateBarcodeRows(input:unknown,b:string,products:readonly Row[],ingredients:readonly Row[]=[]):Row[]{
 if(!Array.isArray(input))throw Error("Missing barcode records.");
 const byId=new Set(products.map(p=>p.id)),blocked=new Set(ingredients.map(p=>p.product_id)),owners=new Map<string,Set<unknown>>(),seen=new Set<string>(),counts=new Map<number,number>();
 for(const p of products){const key=String(p.sku).trim().toLowerCase(),set=owners.get(key)??new Set();set.add(p.id);owners.set(key,set);}
 for(const row of input){
  if(!row||typeof row!=="object"||Object.keys(row).length!==3||row.business_id!==b||!Number.isSafeInteger(row.product_id)||!byId.has(row.product_id)||blocked.has(row.product_id)||typeof row.code!=="string"||normalizeBarcodes([row.code])[0]!==row.code)throw Error("Invalid barcode record.");
  const key=row.code.toLowerCase(),n=(counts.get(row.product_id)??0)+1;
  if(seen.has(key)||[...(owners.get(key)??[])].some(id=>id!==row.product_id)||n>20)throw Error("Duplicate or conflicting barcode.");
  seen.add(key);counts.set(row.product_id,n);
 }
 return input as Row[];
}
export async function insertBarcodeRows(db:CheckoutDatabase,rows:readonly Row[]){for(const row of rows)await db.runAsync("INSERT INTO product_barcodes(business_id,product_id,code) VALUES(?,?,?)",[row.business_id,row.product_id,row.code]);}
export async function deleteBarcodeRows(db:CheckoutDatabase,b:string){await db.runAsync("DELETE FROM product_barcodes WHERE business_id=?",[b]);}
