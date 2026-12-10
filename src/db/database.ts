import * as SQLite from "expo-sqlite";
import { SEED_PRODUCTS } from "./seed";

let initialization: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!initialization) {
    initialization = (async () => {
      const db = await SQLite.openDatabaseAsync("agrivet-pos.db");
      await db.execAsync("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");
      await db.execAsync(
        "CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY AUTOINCREMENT,sku TEXT UNIQUE NOT NULL,name TEXT NOT NULL,category TEXT NOT NULL,subcategory TEXT NOT NULL,price_per_kg REAL NOT NULL CHECK(price_per_kg>=0),sack_kg REAL NOT NULL DEFAULT 50 CHECK(sack_kg>0),sack_price REAL NOT NULL DEFAULT 0 CHECK(sack_price>=0),allow_peso_sale INTEGER NOT NULL DEFAULT 1 CHECK(allow_peso_sale IN (0,1)),stock_qty REAL NOT NULL DEFAULT 0 CHECK(stock_qty>=0),low_stock_threshold REAL NOT NULL DEFAULT 25 CHECK(low_stock_threshold>=0),image_uri TEXT,batch_number TEXT,expiry_date TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP,updated_at TEXT DEFAULT CURRENT_TIMESTAMP); CREATE TABLE IF NOT EXISTS sales(id INTEGER PRIMARY KEY AUTOINCREMENT,invoice_no TEXT UNIQUE NOT NULL,subtotal REAL NOT NULL,total_amount REAL NOT NULL,amount_tendered REAL NOT NULL,change_amount REAL NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP); CREATE TABLE IF NOT EXISTS sale_items(id INTEGER PRIMARY KEY AUTOINCREMENT,sale_id INTEGER NOT NULL REFERENCES sales(id),product_id INTEGER NOT NULL REFERENCES products(id),product_name TEXT NOT NULL,category TEXT NOT NULL DEFAULT '',sale_mode TEXT NOT NULL,quantity_kg REAL NOT NULL,unit_price REAL NOT NULL,line_total REAL NOT NULL); CREATE TABLE IF NOT EXISTS audit_logs(id INTEGER PRIMARY KEY AUTOINCREMENT,timestamp TEXT DEFAULT CURRENT_TIMESTAMP,action_type TEXT NOT NULL,product_id INTEGER,product_name TEXT NOT NULL,reference_no TEXT,old_value TEXT,new_value TEXT,delta_display TEXT,details TEXT NOT NULL); CREATE INDEX IF NOT EXISTS idx_product_name ON products(name COLLATE NOCASE); CREATE INDEX IF NOT EXISTS idx_audit_time ON audit_logs(timestamp DESC);",
      );
      const columns = await db.getAllAsync<{ name: string }>(
        "PRAGMA table_info(products)",
      );
      if (!columns.some((column) => column.name === "sack_kg"))
        await db.execAsync(
          "ALTER TABLE products ADD COLUMN sack_kg REAL NOT NULL DEFAULT 50 CHECK(sack_kg>0)",
        );
      const hadSackPrice = columns.some(
        (column) => column.name === "sack_price",
      );
      if (!hadSackPrice) {
        await db.execAsync(
          "ALTER TABLE products ADD COLUMN sack_price REAL NOT NULL DEFAULT 0 CHECK(sack_price>=0)",
        );
        await db.execAsync(
          "UPDATE products SET sack_price=price_per_kg*sack_kg WHERE price_per_kg>0",
        );
      }
      if (!columns.some((column) => column.name === "allow_peso_sale"))
        await db.execAsync(
          "ALTER TABLE products ADD COLUMN allow_peso_sale INTEGER NOT NULL DEFAULT 1 CHECK(allow_peso_sale IN (0,1))",
        );
      if (!columns.some((column) => column.name === "batch_number"))
        await db.execAsync("ALTER TABLE products ADD COLUMN batch_number TEXT");
      if (!columns.some((column) => column.name === "expiry_date"))
        await db.execAsync("ALTER TABLE products ADD COLUMN expiry_date TEXT");
      const saleItemColumns = await db.getAllAsync<{ name: string }>(
        "PRAGMA table_info(sale_items)",
      );
      if (!saleItemColumns.some((column) => column.name === "category"))
        await db.execAsync(
          "ALTER TABLE sale_items ADD COLUMN category TEXT NOT NULL DEFAULT ''",
        );
      const count = await db.getFirstAsync<{ count: number }>(
        "SELECT COUNT(*) count FROM products",
      );
      if (!count?.count) {
        await db.withTransactionAsync(async () => {
          for (const product of SEED_PRODUCTS) {
            await db.runAsync(
              "INSERT INTO products(sku,name,category,subcategory,price_per_kg,sack_kg,sack_price,allow_peso_sale,low_stock_threshold,stock_qty) VALUES(?,?,?,?,?,?,?,1,?,0)",
              [
                product.sku,
                product.name,
                product.category,
                product.subcategory,
                product.price,
                product.sackKg,
                product.price * product.sackKg,
                product.lowStockThreshold,
              ],
            );
          }
        });
      }
      return db;
    })();
  }
  try {
    return await initialization;
  } catch (error) {
    initialization = null;
    throw error;
  }
}
