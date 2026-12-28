import {deleteWarrantyClaims} from "./warranty-claims";
import {deleteSettlementRows} from "./checkout-settlement";
import {deleteKitchenRows} from "./kitchen-orders";
import {deleteBarcodeRows} from "./product-barcodes";
import {deleteSerialTables} from "./serial-inventory";
import {deleteDepositTables} from "./container-deposits";
import {deleteRefundTables} from "./sale-refunds";
import {deleteServiceRows} from "./service-products";
import {deleteMadeToOrderRows} from "./made-to-order";
import {deleteModifierConsumptions} from "./modifier-consumption";
import {deleteIngredientRows} from "./ingredient-inventory";
import {deletePreparationTables} from "./preparation";
import {deleteBatchTables} from "./batch-inventory";
import {deleteVariantTables} from "./variant-family";
import type {CheckoutDatabase} from "./universal-checkout";
import {UNIVERSAL_BACKUP_COLUMNS,universalNames,emptyUniversalTables,validateUniversalTables,type UniversalBackupTables} from "./universal-backup";
import type {Row} from "./backup-format";
import {previewLegacyCatalog} from "./legacy-conversion";
import {createWriteQueue} from "./write-queue";
import {insertBoundRows} from "./bulk-insert";

/** Caller owns the connection/queue and any required transaction. */
export async function readUniversalTables(db:CheckoutDatabase,businessId:string):Promise<UniversalBackupTables>{
 const tables=emptyUniversalTables();
 for(const table of universalNames)tables[table]=await db.getAllAsync<Row>("SELECT "+UNIVERSAL_BACKUP_COLUMNS[table].join(",")+" FROM "+table+" WHERE business_id=?",[businessId]);
 return validateUniversalTables(tables,businessId);
}
export async function insertUniversalTables(db:CheckoutDatabase,businessId:string,input:unknown){
 const tables=validateUniversalTables(input,businessId);
 for(const table of universalNames){
  const columns=UNIVERSAL_BACKUP_COLUMNS[table];
  await insertBoundRows(db,"INSERT INTO "+table+"("+columns.join(",")+") VALUES ",columns.length,tables[table].map(row=>columns.map(c=>row[c])));
 }
}
export async function deleteUniversalTables(db:CheckoutDatabase,businessId:string){
 await deleteWarrantyClaims(db,businessId);
 await deleteSettlementRows(db,businessId);
 await deleteKitchenRows(db,businessId);
 await deleteBarcodeRows(db,businessId);
 await deleteSerialTables(db,businessId);
 await deleteDepositTables(db,businessId);
 await deleteRefundTables(db,businessId);
 await deleteServiceRows(db,businessId);
 await deleteMadeToOrderRows(db,businessId);
 await deleteModifierConsumptions(db,businessId);
 await deletePreparationTables(db,businessId);
 await deleteIngredientRows(db,businessId);
 await deleteBatchTables(db,businessId);
 await deleteVariantTables(db,businessId);
 for(const table of [...universalNames].reverse())await db.runAsync("DELETE FROM "+table+" WHERE business_id=?",[businessId]);
}
/** Atomic preparation on a dedicated staging database. Never call this on the active legacy database. */
export function createUniversalPersistence(db:CheckoutDatabase){
 const enqueue=createWriteQueue();
 async function transaction<T>(action:()=>Promise<T>):Promise<T>{
  return enqueue(async()=>{
   await db.execAsync("BEGIN IMMEDIATE");
   try{
    const result=await action();
    if((await db.getAllAsync("PRAGMA foreign_key_check")).length)throw Error("Universal relationship validation failed.");
    await db.execAsync("COMMIT");return result;
   }catch(e){try{await db.execAsync("ROLLBACK");}catch{/* preserve original failure */}throw e;}
  });
 }
 async function requireBusiness(id:string){
  if(!id.trim()||!(await db.getFirstAsync("SELECT id FROM business_profiles WHERE id=?",[id])))throw Error("Business unavailable.");
 }
 return {
  stageLegacyCatalog(businessId:string,timestamp:string){
   return transaction(async()=>{
    await requireBusiness(businessId);
    const current=await readUniversalTables(db,businessId);
    if(universalNames.some(t=>current[t].length))throw Error("Canonical records already exist; conversion cannot be repeated.");
    const products=await db.getAllAsync<Row>("SELECT * FROM products WHERE business_id=? ORDER BY id",[businessId]);
    const next=previewLegacyCatalog(businessId,products,timestamp);
    await insertUniversalTables(db,businessId,next);
    return readUniversalTables(db,businessId);
   });
  },
  replaceUniversalBackup(businessId:string,input:unknown){
   const tables=validateUniversalTables(input,businessId);
   // Copy caller-owned data before asynchronous execution.
   const snapshot=JSON.parse(JSON.stringify(tables)) as UniversalBackupTables;
   return transaction(async()=>{
    await requireBusiness(businessId);
    if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM variant_families WHERE business_id=?",[businessId]))?.n)throw Error("Variant records require complete business restore.");
    if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM batch_tracking WHERE business_id=?",[businessId]))?.n)throw Error("Batch records require complete business restore.");
    if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM product_preparation WHERE business_id=?",[businessId]))?.n||(await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM production_runs WHERE business_id=?",[businessId]))?.n)throw Error("Preparation records require complete business restore.");
    if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM ingredient_products WHERE business_id=?",[businessId]))?.n)throw Error("Ingredient records require complete business restore.");
    if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM modifier_consumptions WHERE business_id=?",[businessId]))?.n)throw Error("Modifier consumption records require complete business restore.");
    if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM made_to_order_products WHERE business_id=?",[businessId]))?.n)throw Error("Made-to-order records require complete business restore.");
    if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM service_products WHERE business_id=?",[businessId]))?.n)throw Error("Service records require complete business restore.");
    if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM sale_refunds WHERE business_id=?",[businessId]))?.n)throw Error("Refund records require complete business restore.");
    for(const table of ["serial_configs","container_deposits","product_barcodes","kitchen_orders","checkout_settlements","warranty_claims","suppliers","purchase_receipts","sale_costs","cost_additions","operating_expenses","cash_sessions","cash_movements","held_orders"])if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM "+table+" WHERE business_id=?",[businessId]))?.n)throw Error("Specialized records require complete business restore.");
    await deleteUniversalTables(db,businessId);
    await insertUniversalTables(db,businessId,snapshot);
    return readUniversalTables(db,businessId);
   });
  }
 };
}
