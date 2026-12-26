import type {MigrationDatabase} from "./migrations";

/** Staging schema only. No operational writer may use these tables before the cutover. */
export const UNIVERSAL_TABLES=["universal_products","selling_options","stock_movements","universal_sales","universal_sale_items"] as const;
export async function createUniversalSchema(db:MigrationDatabase){
 await db.execAsync(`
 CREATE TABLE universal_products (
  business_id TEXT NOT NULL REFERENCES business_profiles(id),
  id INTEGER NOT NULL CHECK(typeof(id)='integer' AND id>0),
  sku TEXT NOT NULL COLLATE NOCASE CHECK(length(trim(sku))>0),
  name TEXT NOT NULL CHECK(length(trim(name))>0),
  category TEXT NOT NULL CHECK(length(trim(category))>0),
  stock_unit TEXT NOT NULL CHECK(stock_unit IN ('piece','gram','millimeter','milliliter')),
  stock_units INTEGER NOT NULL CHECK(typeof(stock_units)='integer' AND stock_units BETWEEN 0 AND 9007199254740991),
  low_stock_units INTEGER NOT NULL CHECK(typeof(low_stock_units)='integer' AND low_stock_units BETWEEN 0 AND 9007199254740991),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  PRIMARY KEY(business_id,id), UNIQUE(business_id,sku), UNIQUE(business_id,id,stock_unit)
 );
 CREATE TABLE selling_options (
  business_id TEXT NOT NULL, product_id INTEGER NOT NULL, id TEXT NOT NULL CHECK(length(trim(id))>0),
  label TEXT NOT NULL CHECK(length(trim(label))>0),
  stock_unit TEXT NOT NULL CHECK(stock_unit IN ('piece','gram','millimeter','milliliter')),
  stock_per_option INTEGER NOT NULL CHECK(typeof(stock_per_option)='integer' AND stock_per_option BETWEEN 1 AND 9007199254740991),
  price_centavos INTEGER NOT NULL CHECK(typeof(price_centavos)='integer' AND price_centavos BETWEEN 1 AND 9007199254740991),
  quantity_scale INTEGER NOT NULL CHECK(typeof(quantity_scale)='integer' AND quantity_scale BETWEEN 1 AND 9007199254740991 AND (stock_unit<>'piece' OR quantity_scale=1)),
  PRIMARY KEY(business_id,product_id,id),
  FOREIGN KEY(business_id,product_id,stock_unit) REFERENCES universal_products(business_id,id,stock_unit)
 );
 CREATE TABLE stock_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT, business_id TEXT NOT NULL, product_id INTEGER NOT NULL,
  stock_unit TEXT NOT NULL CHECK(stock_unit IN ('piece','gram','millimeter','milliliter')),
  kind TEXT NOT NULL CHECK(kind IN ('opening','restock','sale','adjustment','return','damage')),
  delta INTEGER NOT NULL CHECK(typeof(delta)='integer' AND delta BETWEEN -9007199254740991 AND 9007199254740991 AND delta<>0),
  balance_after INTEGER NOT NULL CHECK(typeof(balance_after)='integer' AND balance_after BETWEEN 0 AND 9007199254740991),
  reference TEXT NOT NULL CHECK(length(trim(reference))>0), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK((kind IN ('sale','damage') AND delta<0) OR (kind IN ('opening','restock','return') AND delta>0) OR kind='adjustment'),
  FOREIGN KEY(business_id,product_id,stock_unit) REFERENCES universal_products(business_id,id,stock_unit)
 );
 CREATE INDEX stock_movement_product_idx ON stock_movements(business_id,product_id,id);
 CREATE TABLE universal_sales (
  business_id TEXT NOT NULL REFERENCES business_profiles(id), id INTEGER NOT NULL CHECK(typeof(id)='integer' AND id>0),
  request_id TEXT NOT NULL CHECK(length(trim(request_id))>0), invoice_no TEXT NOT NULL CHECK(length(trim(invoice_no))>0),
  total_centavos INTEGER NOT NULL CHECK(typeof(total_centavos)='integer' AND total_centavos BETWEEN 1 AND 9007199254740991),
  tender_centavos INTEGER NOT NULL CHECK(typeof(tender_centavos)='integer' AND tender_centavos BETWEEN total_centavos AND 9007199254740991),
  change_centavos INTEGER NOT NULL CHECK(typeof(change_centavos)='integer' AND change_centavos=tender_centavos-total_centavos),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(business_id,id), UNIQUE(business_id,request_id), UNIQUE(business_id,invoice_no)
 );
 CREATE TABLE universal_sale_items (
  business_id TEXT NOT NULL, sale_id INTEGER NOT NULL, line_no INTEGER NOT NULL CHECK(typeof(line_no)='integer' AND line_no>0),
  product_id INTEGER NOT NULL, product_name TEXT NOT NULL, option_label TEXT NOT NULL,
  stock_unit TEXT NOT NULL CHECK(stock_unit IN ('piece','gram','millimeter','milliliter')),
  stock_units INTEGER NOT NULL CHECK(typeof(stock_units)='integer' AND stock_units BETWEEN 1 AND 9007199254740991),
  price_centavos INTEGER NOT NULL CHECK(typeof(price_centavos)='integer' AND price_centavos BETWEEN 1 AND 9007199254740991),
  line_total_centavos INTEGER NOT NULL CHECK(typeof(line_total_centavos)='integer' AND line_total_centavos BETWEEN 1 AND 9007199254740991),
  PRIMARY KEY(business_id,sale_id,line_no),
  FOREIGN KEY(business_id,sale_id) REFERENCES universal_sales(business_id,id),
  FOREIGN KEY(business_id,product_id,stock_unit) REFERENCES universal_products(business_id,id,stock_unit)
 );
 `);
}
/** Legacy backup/reset cannot silently discard canonical data during staged rollout. */
export async function assertUniversalTablesEmpty(db:Pick<MigrationDatabase,"getFirstAsync">){
 for(const table of UNIVERSAL_TABLES){
  if((await db.getFirstAsync<{n:number}>(`SELECT COUNT(*) n FROM ${table}`))?.n)throw Error("Universal POS data exists. This operation requires the upgraded backup and reset engine.");
 }
}
