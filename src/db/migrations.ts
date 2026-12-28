import {createHeldOrderSchema} from "./held-orders";
import {createRegisterSchema} from "./register-core";
import {createProfitSchema} from "./profit-core";
import {createPurchasingSchema} from "./purchasing";
import {createReceiptPreferenceSchema} from "./receipt-core";
import {createBusinessFeatureSchema} from "./business-features";
import {createWarrantySchema} from "./warranty-claims";
import {createSettlementSchema} from "./checkout-settlement";
import {createKitchenSchema} from "./kitchen-orders";
import {createBarcodeSchema} from "./product-barcodes";
import {createSerialSchema} from "./serial-inventory";
import {createDepositSchema} from "./container-deposits";
import {createRefundSchema} from "./sale-refunds";
import {createServiceSchema} from "./service-products";
import {createMadeToOrderSchema} from "./made-to-order";
import {createModifierConsumptionSchema} from "./modifier-consumption";
import {createIngredientSchema} from "./ingredient-inventory";
import {createPreparationSchema} from "./preparation";
import {widenMeasurementConstraints} from "./measurement-schema";
import {createBatchSchema} from "./batch-inventory";
import {createVariantSchema} from "./variant-family";
import {createLegacyReceiptSchema} from "./legacy-checkout-recovery";
import {createCatalogActivitySchema} from "./catalog-activity";
import {createHistoryIndexes} from "./history-query";
import {createCheckoutFeedbackSchema} from "./checkout-feedback-core";
import {createQuickAccessSchema} from "./quick-access-core";
import {createPendingCheckoutSchema} from "./pending-checkout";
import {addEngineSelection} from "./engine-selection";
import {addCutoverMetadata} from "./cutover-schema";
import {createUniversalSchema} from "./universal-schema";
import { createDefaultBusinessConfiguration } from "../business/configuration";

import { AGRIVET_TEMPLATE } from "../templates/registry";

export const SCHEMA_VERSION = 36;
export const LEGACY_BUSINESS_ID = "legacy-agrivet";
const TABLES = ["products", "sales", "sale_items", "audit_logs"] as const;

// Structural subset of Expo SQLite, also usable by the migration test adapter.
export interface MigrationDatabase {
  execAsync(sql: string): Promise<void>;
  getAllAsync<T>(sql: string): Promise<T[]>;
  getFirstAsync<T>(sql: string): Promise<T | null>;
  runAsync(sql: string, params: (string | number | null)[]): Promise<unknown>;
}
export type RecoverySnapshot = () => Promise<void>;

const CORE_SCHEMA = "CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY AUTOINCREMENT,sku TEXT UNIQUE NOT NULL,name TEXT NOT NULL,category TEXT NOT NULL,subcategory TEXT NOT NULL,price_per_kg REAL NOT NULL CHECK(price_per_kg>=0),sack_kg REAL NOT NULL DEFAULT 50 CHECK(sack_kg>0),sack_price REAL NOT NULL DEFAULT 0 CHECK(sack_price>=0),allow_peso_sale INTEGER NOT NULL DEFAULT 1 CHECK(allow_peso_sale IN (0,1)),stock_qty REAL NOT NULL DEFAULT 0 CHECK(stock_qty>=0),low_stock_threshold REAL NOT NULL DEFAULT 25 CHECK(low_stock_threshold>=0),image_uri TEXT,batch_number TEXT,expiry_date TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP,updated_at TEXT DEFAULT CURRENT_TIMESTAMP); CREATE TABLE IF NOT EXISTS sales(id INTEGER PRIMARY KEY AUTOINCREMENT,invoice_no TEXT UNIQUE NOT NULL,subtotal REAL NOT NULL,total_amount REAL NOT NULL,amount_tendered REAL NOT NULL,change_amount REAL NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP); CREATE TABLE IF NOT EXISTS sale_items(id INTEGER PRIMARY KEY AUTOINCREMENT,sale_id INTEGER NOT NULL REFERENCES sales(id),product_id INTEGER NOT NULL REFERENCES products(id),product_name TEXT NOT NULL,category TEXT NOT NULL DEFAULT '',sale_mode TEXT NOT NULL,quantity_kg REAL NOT NULL,unit_price REAL NOT NULL,line_total REAL NOT NULL); CREATE TABLE IF NOT EXISTS audit_logs(id INTEGER PRIMARY KEY AUTOINCREMENT,timestamp TEXT DEFAULT CURRENT_TIMESTAMP,action_type TEXT NOT NULL,product_id INTEGER,product_name TEXT NOT NULL,reference_no TEXT,old_value TEXT,new_value TEXT,delta_display TEXT,details TEXT NOT NULL); CREATE INDEX IF NOT EXISTS idx_product_name ON products(name COLLATE NOCASE); CREATE INDEX IF NOT EXISTS idx_audit_time ON audit_logs(timestamp DESC);";

async function columns(db: MigrationDatabase, table: string) {
  return new Set((await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`)).map(c => c.name));
}
async function addColumn(db: MigrationDatabase, table: string, name: string, definition: string) {
  if ((await columns(db, table)).has(name)) return false;
  await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
  return true;
}
async function assertIntegrity(db: MigrationDatabase) {
  const checks = await db.getAllAsync<{ integrity_check: string }>("PRAGMA integrity_check");
  if (checks.length !== 1 || checks[0].integrity_check !== "ok") {
    throw new Error("SQLite integrity check failed; database was not reset.");
  }
  if ((await db.getAllAsync("PRAGMA foreign_key_check")).length) {
    throw new Error("SQLite foreign-key check failed; database was not reset.");
  }
}
async function rowCounts(db: MigrationDatabase, tables: readonly string[]) {
  const result: Record<string, number> = {};
  for (const table of tables) {
    result[table] = (await db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) AS count FROM ${table}`))!.count;
  }
  return result;
}

/** Run only during exclusive startup, before exposing the database to repositories. */
export async function migrateDatabase(db: MigrationDatabase, snapshot: RecoverySnapshot): Promise<void> {
  const version = (await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version"))?.user_version ?? 0;
  if (version > SCHEMA_VERSION || version < 0) throw new Error("Unsupported database schema version.");
  if (version === SCHEMA_VERSION) return;
  if(version===31||version===32||version===33||version===34||version===35){
    await assertIntegrity(db);await snapshot();await db.execAsync("BEGIN IMMEDIATE");
    try{await createReceiptPreferenceSchema(db);await createPurchasingSchema(db);await createProfitSchema(db);await createRegisterSchema(db);await createHeldOrderSchema(db);await assertIntegrity(db);await db.execAsync(`PRAGMA user_version=${SCHEMA_VERSION}`);await db.execAsync("COMMIT");}catch(e){try{await db.execAsync("ROLLBACK");}catch{}throw e;}
    return;
  }
  if(version===9||version===10||version===11||version===12||version===13||version===14||version===15||version===16||version===17||version===18||version===19||version===20||version===21||version===22||version===23||version===24||version===25||version===26||version===27||version===28||version===29||version===30){
    await assertIntegrity(db);await snapshot();await db.execAsync("PRAGMA foreign_keys=OFF; PRAGMA legacy_alter_table=ON;");await db.execAsync("BEGIN IMMEDIATE");
    try{await widenTemplateConstraint(db);await widenMeasurementConstraints(db);await createQuickAccessSchema(db);await createCheckoutFeedbackSchema(db);await createHistoryIndexes(db);await createCatalogActivitySchema(db);await createLegacyReceiptSchema(db);await createVariantSchema(db);await createBatchSchema(db);await createPreparationSchema(db);await createIngredientSchema(db);await createModifierConsumptionSchema(db);await createMadeToOrderSchema(db);await createServiceSchema(db);await createRefundSchema(db);await createSerialSchema(db);await createDepositSchema(db);await createBarcodeSchema(db);await createKitchenSchema(db);await createSettlementSchema(db);await createWarrantySchema(db);await createBusinessFeatureSchema(db);await createReceiptPreferenceSchema(db);await createPurchasingSchema(db);await createProfitSchema(db);await createRegisterSchema(db);await createHeldOrderSchema(db);await assertIntegrity(db);await db.execAsync(`PRAGMA user_version=${SCHEMA_VERSION}`);await db.execAsync("COMMIT");}
    catch(error){try{await db.execAsync("ROLLBACK");}catch{}throw error;}
    finally{await db.execAsync("PRAGMA legacy_alter_table=OFF; PRAGMA foreign_keys=ON;");}
    return;
  }
  if (version === 1 || version === 2 || version === 3 || version === 4 || version === 5 || version === 6 || version === 7 || version === 8) {
    await assertIntegrity(db);
    await snapshot();
    await db.execAsync("PRAGMA foreign_keys=OFF; PRAGMA legacy_alter_table=ON;");
    await db.execAsync("BEGIN IMMEDIATE");
    try {
      if(version===1)await migrateCategories(db);
      if(version<3)await createUniversalSchema(db);
      await addCutoverMetadata(db);
      await widenMeasurementConstraints(db);
      await addEngineSelection(db);
    await createPendingCheckoutSchema(db);
      await widenTemplateConstraint(db);
      await createQuickAccessSchema(db);await createCheckoutFeedbackSchema(db);await createHistoryIndexes(db);await createCatalogActivitySchema(db);await createLegacyReceiptSchema(db);await createVariantSchema(db);await createBatchSchema(db);await createPreparationSchema(db);await createIngredientSchema(db);await createModifierConsumptionSchema(db);await createMadeToOrderSchema(db);await createServiceSchema(db);await createRefundSchema(db);await createSerialSchema(db);await createDepositSchema(db);await createBarcodeSchema(db);await createKitchenSchema(db);await createSettlementSchema(db);await createWarrantySchema(db);await createBusinessFeatureSchema(db);await createReceiptPreferenceSchema(db);await createPurchasingSchema(db);await createProfitSchema(db);await createRegisterSchema(db);await createHeldOrderSchema(db);
      await assertIntegrity(db);
      await db.execAsync(`PRAGMA user_version=${SCHEMA_VERSION}`);
      await db.execAsync("COMMIT");
    } catch (error) {
      try { await db.execAsync("ROLLBACK"); } catch { /* Preserve failure. */ }
      throw error;
    } finally {await db.execAsync("PRAGMA legacy_alter_table=OFF; PRAGMA foreign_keys=ON;");}
    return;
  }
  const existing = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
  const names = new Set(existing.map(row => row.name));
  const legacy = TABLES.some(table => names.has(table));
  if (existing.length && !legacy) throw new Error("Unrecognized local database; refusing to overwrite it.");
  if (legacy && !TABLES.every(table => names.has(table))) {
    throw new Error("Incomplete legacy schema; database requires recovery.");
  }
  if (legacy) {
    await assertIntegrity(db);
    await snapshot(); // WAL-consistent recovery copy must succeed before any schema write.
  }
  await db.execAsync("BEGIN IMMEDIATE");
  try {
    const before = legacy ? await rowCounts(db, TABLES) : {};
    await db.execAsync(CORE_SCHEMA);
    // Preserve prior additive upgrade behavior, but never recalculate an existing sack price.
    await addColumn(db, "products", "sack_kg", "REAL NOT NULL DEFAULT 50 CHECK(sack_kg>0)");
    if (await addColumn(db, "products", "sack_price", "REAL NOT NULL DEFAULT 0 CHECK(sack_price>=0)")) {
      await db.execAsync("UPDATE products SET sack_price=price_per_kg*sack_kg WHERE price_per_kg>0");
    }
    await addColumn(db, "products", "allow_peso_sale", "INTEGER NOT NULL DEFAULT 1 CHECK(allow_peso_sale IN (0,1))");
    await addColumn(db, "products", "batch_number", "TEXT");
    await addColumn(db, "products", "expiry_date", "TEXT");
    await addColumn(db, "sale_items", "category", "TEXT NOT NULL DEFAULT ''");

    await db.execAsync(`
      CREATE TABLE business_profiles (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL CHECK(length(trim(name))>0),
        logo_uri TEXT,
        address TEXT,
        contact TEXT,
        template_id TEXT NOT NULL CHECK(template_id IN ('agrivet','general-retail','milk-tea-coffee','restaurant-quick-service','hardware-construction','grocery-convenience','pharmacy-medical-supplies','bakery-pastry','fashion-apparel','electronics-accessories','water-refilling','salon-barbershop','custom-business')),
        currency TEXT NOT NULL CHECK(currency='PHP'),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE business_settings (
        business_id TEXT PRIMARY KEY NOT NULL REFERENCES business_profiles(id),
        template_version INTEGER NOT NULL CHECK(template_version>0),
        layout_id TEXT NOT NULL CHECK(layout_id IN ('product-grid','compact-list')),
        appearance_json TEXT NOT NULL
      );
      CREATE TRIGGER immutable_business_identity BEFORE UPDATE OF id,template_id,currency ON business_profiles
      WHEN NEW.id<>OLD.id OR NEW.template_id<>OLD.template_id OR NEW.currency<>OLD.currency
      BEGIN SELECT RAISE(ABORT,'Business identity, template and currency are immutable'); END;
      CREATE TRIGGER protect_business_profile_delete BEFORE DELETE ON business_profiles
      BEGIN SELECT RAISE(ABORT,'Business deletion is not supported'); END;
    `);
    if (legacy) {
      const config = createDefaultBusinessConfiguration();
      await db.runAsync("INSERT INTO business_profiles(id,name,template_id,currency) VALUES(?,?,?,?)", [LEGACY_BUSINESS_ID,"AgriVet POS","agrivet","PHP"]);
      await db.runAsync("INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES(?,?,?,?)", [LEGACY_BUSINESS_ID,config.templateVersion,config.layoutId,JSON.stringify(config.appearance)]);
    }
    // Interim default keeps legacy repository INSERT statements compatible until Phase 2C.
    // SQLite cannot add a NOT NULL REFERENCES column with a non-NULL default to populated tables.
    // Ownership is therefore guarded by triggers until the explicit repository migration.
    for (const table of TABLES) {
      await addColumn(db, table, "business_id", `TEXT NOT NULL DEFAULT '${LEGACY_BUSINESS_ID}'`);
      await db.execAsync(`
        CREATE INDEX idx_${table}_business ON ${table}(business_id);
        CREATE TRIGGER ${table}_business_insert BEFORE INSERT ON ${table}
        WHEN NOT EXISTS(SELECT 1 FROM business_profiles WHERE id=NEW.business_id)
        BEGIN SELECT RAISE(ABORT,'Business profile required'); END;
        CREATE TRIGGER ${table}_business_update BEFORE UPDATE OF business_id ON ${table}
        WHEN NEW.business_id<>OLD.business_id
        BEGIN SELECT RAISE(ABORT,'Record ownership cannot change'); END;
      `);
    }
    await db.execAsync(`
      CREATE TRIGGER sale_items_relationship_insert BEFORE INSERT ON sale_items
      WHEN NOT EXISTS(SELECT 1 FROM sales WHERE id=NEW.sale_id AND business_id=NEW.business_id)
        OR NOT EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND business_id=NEW.business_id)
      BEGIN SELECT RAISE(ABORT,'Sale item business mismatch'); END;
      CREATE TRIGGER sale_items_relationship_update BEFORE UPDATE OF sale_id,product_id ON sale_items
      WHEN NOT EXISTS(SELECT 1 FROM sales WHERE id=NEW.sale_id AND business_id=NEW.business_id)
        OR NOT EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND business_id=NEW.business_id)
      BEGIN SELECT RAISE(ABORT,'Sale item business mismatch'); END;
    `);
    // Existing records must still have their original row counts. New databases stay empty.
    const after = await rowCounts(db, TABLES);
    for (const table of TABLES) {
      if (after[table] !== (before[table] ?? 0)) throw new Error(`Migration changed ${table} record count.`);
      const invalid = await db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) AS count FROM ${table} t LEFT JOIN business_profiles b ON b.id=t.business_id WHERE b.id IS NULL`);
      if (invalid?.count) throw new Error(`Unassigned records in ${table}.`);
    }
    await migrateCategories(db);
    await createUniversalSchema(db);
    await addCutoverMetadata(db);
    await addEngineSelection(db);
    await createPendingCheckoutSchema(db);
    await createQuickAccessSchema(db);await createCheckoutFeedbackSchema(db);await createHistoryIndexes(db);await createCatalogActivitySchema(db);await createLegacyReceiptSchema(db);await createVariantSchema(db);await createBatchSchema(db);await createPreparationSchema(db);await createIngredientSchema(db);await createModifierConsumptionSchema(db);await createMadeToOrderSchema(db);await createServiceSchema(db);await createRefundSchema(db);await createSerialSchema(db);await createDepositSchema(db);await createBarcodeSchema(db);await createKitchenSchema(db);await createSettlementSchema(db);await createWarrantySchema(db);await createBusinessFeatureSchema(db);await createReceiptPreferenceSchema(db);await createPurchasingSchema(db);await createProfitSchema(db);await createRegisterSchema(db);await createHeldOrderSchema(db);
    await assertIntegrity(db);
    await db.execAsync(`PRAGMA user_version=${SCHEMA_VERSION}`);
    await db.execAsync("COMMIT");
  } catch (error) {
    try { await db.execAsync("ROLLBACK"); } catch { /* Preserve original failure. */ }
    throw error;
  }
}

/** Additive migration; preserve existing product/category snapshots without rewriting them. */
async function migrateCategories(db: MigrationDatabase) {
  await db.execAsync("CREATE TABLE business_categories(id INTEGER PRIMARY KEY AUTOINCREMENT,business_id TEXT NOT NULL REFERENCES business_profiles(id),name TEXT NOT NULL COLLATE NOCASE CHECK(length(trim(name))>0),UNIQUE(business_id,name))");
  const businesses = await db.getAllAsync<{id:string}>("SELECT id FROM business_profiles");
  for (const business of businesses) {
    for (const name of AGRIVET_TEMPLATE.defaultCategories) {
      await db.runAsync("INSERT OR IGNORE INTO business_categories(business_id,name) VALUES(?,?)",[business.id,name]);
    }
  }
  await db.execAsync("INSERT OR IGNORE INTO business_categories(business_id,name) SELECT DISTINCT business_id,category FROM products WHERE length(trim(category))>0");
}

/** Exclusive startup only, with foreign keys disabled outside the transaction. Preserve all profile IDs and referenced table names. */
async function widenTemplateConstraint(db:MigrationDatabase){
 const row=await db.getFirstAsync<{sql:string}>("SELECT sql FROM sqlite_master WHERE type='table' AND name='business_profiles'");
 if(row?.sql.includes("hardware-construction")&&row.sql.includes("grocery-convenience")&&row.sql.includes("pharmacy-medical-supplies")&&row.sql.includes("custom-business")&&row.sql.includes("bakery-pastry")&&row.sql.includes("fashion-apparel")&&row.sql.includes("electronics-accessories")&&row.sql.includes("water-refilling")&&row.sql.includes("salon-barbershop"))return;
 const before=await rowCounts(db,["business_profiles"]);
 await db.execAsync(`CREATE TABLE business_profiles_next (
 id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL CHECK(length(trim(name))>0),logo_uri TEXT,address TEXT,contact TEXT,
 template_id TEXT NOT NULL CHECK(template_id IN ('agrivet','general-retail','milk-tea-coffee','restaurant-quick-service','hardware-construction','grocery-convenience','pharmacy-medical-supplies','bakery-pastry','fashion-apparel','electronics-accessories','water-refilling','salon-barbershop','custom-business')),currency TEXT NOT NULL CHECK(currency='PHP'),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,operational_engine TEXT NOT NULL DEFAULT 'legacy' CHECK(operational_engine IN ('legacy','universal')));
 INSERT INTO business_profiles_next SELECT id,name,logo_uri,address,contact,template_id,currency,created_at,operational_engine FROM business_profiles;`);
 const fields="id,name,logo_uri,address,contact,template_id,currency,created_at,operational_engine";
 if(await db.getFirstAsync("SELECT "+fields+" FROM business_profiles EXCEPT SELECT "+fields+" FROM business_profiles_next LIMIT 1")||await db.getFirstAsync("SELECT "+fields+" FROM business_profiles_next EXCEPT SELECT "+fields+" FROM business_profiles LIMIT 1"))throw Error("Profile migration changed records.");
 await db.execAsync(`DROP TABLE business_profiles;
 ALTER TABLE business_profiles_next RENAME TO business_profiles;
 CREATE TRIGGER immutable_business_identity BEFORE UPDATE OF id,template_id,currency ON business_profiles
 WHEN NEW.id<>OLD.id OR NEW.template_id<>OLD.template_id OR NEW.currency<>OLD.currency BEGIN SELECT RAISE(ABORT,'Business identity, template and currency are immutable'); END;
 CREATE TRIGGER protect_business_profile_delete BEFORE DELETE ON business_profiles BEGIN SELECT RAISE(ABORT,'Business deletion is not supported'); END;`);
 if((await rowCounts(db,["business_profiles"])).business_profiles!==before.business_profiles)throw Error("Profile migration changed record counts.");
}
