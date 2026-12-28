import {readHeldBackup,validateHeldBackup,insertHeldBackup} from "./held-orders";
import {readRegisterTables,validateRegisterTables,insertRegisterTables,deleteRegisterTables} from "./register-core";
import {readProfitTables,validateProfitTables,insertProfitTables,deleteProfitTables} from "./profit-core";
import {readPurchasingTables,validatePurchasingTables,insertPurchasingTables,deletePurchasingTables} from "./purchasing";
import {readBusinessFeatures,writeBusinessFeatures} from "./business-features";
import {readWarrantyClaims,validateWarrantyClaims,insertWarrantyClaims} from "./warranty-claims";
import {readSettlementRows,validateSettlementRows,insertSettlementRows} from "./checkout-settlement";
import {readKitchenRows,validateKitchenRows,insertKitchenRows} from "./kitchen-orders";
import {readBarcodeRows,validateBarcodeRows,insertBarcodeRows} from "./product-barcodes";
import {readSerialTables,validateSerialTables,insertSerialTables} from "./serial-inventory";
import {readDepositTables,validateDepositTables,insertDepositTables} from "./container-deposits";
import {readRefundTables,validateRefundTables,insertRefundTables} from "./sale-refunds";
import {readServiceRows,validateServiceRows,insertServiceRows} from "./service-products";
import {readMadeToOrderRows,validateMadeToOrderRows,insertMadeToOrderRows} from "./made-to-order";
import {readModifierConsumptions,validateModifierConsumptions,insertModifierConsumptions} from "./modifier-consumption";
import {validateModifierGroups} from "../domain/preparation";
import {readIngredientRows,validateIngredientRows,insertIngredientRows} from "./ingredient-inventory";
import {readPreparationTables,validatePreparationTables,insertPreparationTables} from "./preparation";
import {batchNames,readBatchTables,validateBatchTables,insertBatchTables} from "./batch-inventory";
import {readVariantTables,validateVariantTables,insertVariantTables,deleteVariantTables} from "./variant-family";
import {CATALOG_ACTIVITY_COLUMNS} from "./catalog-activity";
import type {CheckoutDatabase} from "./universal-checkout";
import {BACKUP_TABLES,type Backup,type Row,type TableName,validateBackup} from "./backup-format";
import {UNIVERSAL_BACKUP_COLUMNS,universalNames,emptyUniversalTables} from "./universal-backup";
import {deleteUniversalTables,insertUniversalTables,readUniversalTables} from "./universal-persistence";
import {collectBackupImages} from "./backup-images";
import {insertBoundRows} from "./bulk-insert";
const names=Object.keys(BACKUP_TABLES) as TableName[];
const operational=["sale_items","audit_logs","sales","products","business_categories"] as const;
export async function assertNoPending(db:CheckoutDatabase){
 if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM pending_checkouts"))?.n)throw Error("Resolve the unconfirmed checkout before backup, restore or reset.");

}
/** Caller owns transaction and serializes all access. */
export async function snapshotBackup(db:CheckoutDatabase,readImage:(uri:string)=>Promise<string>):Promise<Backup>{
 await assertNoPending(db);
 const profiles=await db.getAllAsync<{id:string;operational_engine:string}>("SELECT id,operational_engine FROM business_profiles");
 if(profiles.length!==1)throw Error("Expected one configured business.");
 const engine=profiles[0].operational_engine;
 if(engine!=="legacy"&&engine!=="universal")throw Error("Unknown operational engine.");
 const tables={} as Backup["tables"],universal=emptyUniversalTables();
 for(const table of names)tables[table]=await db.getAllAsync<Row>("SELECT "+BACKUP_TABLES[table].join(",")+" FROM "+table);
 for(const table of universalNames)universal[table]=await db.getAllAsync<Row>("SELECT "+UNIVERSAL_BACKUP_COLUMNS[table].join(",")+" FROM "+table);
 const catalogActivity=await db.getAllAsync<Row>("SELECT "+CATALOG_ACTIVITY_COLUMNS.join(",")+" FROM catalog_activity");
 if(engine==="legacy"&&catalogActivity.length)throw Error("Unexpected catalog activity in legacy backup.");
 const variants=await readVariantTables(db,profiles[0].id);
 if(engine==="legacy"&&(variants.families.length||variants.members.length))throw Error("Unexpected variant records in legacy backup.");
 if(variants.families.length||variants.members.length)validateVariantTables(variants,profiles[0].id,universal.universal_products);
 const hasVariants=variants.families.length>0;
 const batches=await readBatchTables(db,profiles[0].id),hasBatches=batchNames.some(t=>batches[t].length);
 if(hasBatches){if(engine!=="universal")throw Error("Unexpected legacy batch records.");validateBatchTables(batches,profiles[0].id,universal.universal_products,universal.universal_sale_items);}
 const preparation=await readPreparationTables(db,profiles[0].id),hasPreparation=!!(preparation.configurations.length||preparation.production.length);
 if(hasPreparation){if(engine!=="universal")throw Error("Unexpected legacy preparation records.");validatePreparationTables(preparation,profiles[0].id,universal.universal_products,universal.stock_movements);}
 const ingredients=await readIngredientRows(db,profiles[0].id),hasIngredients=ingredients.length>0;
 if(hasIngredients){if(engine!=="universal")throw Error("Unexpected legacy ingredient records.");validateIngredientRows(ingredients,profiles[0].id,universal.universal_products,universal.selling_options,universal.universal_sale_items);}
 const modifierConsumptions=await readModifierConsumptions(db,profiles[0].id);
 const madeToOrder=await readMadeToOrderRows(db,profiles[0].id),hasMadeToOrder=madeToOrder.length>0||modifierConsumptions.some(row=>String(row.reference).startsWith("PREP-"));
 if(hasMadeToOrder){if(engine!=="universal")throw Error("Unexpected legacy preparation mode.");validateMadeToOrderRows(madeToOrder,profiles[0].id,universal.universal_products,ingredients,preparation.configurations,batches.batch_tracking);}
 const hasLinkedModifiers=modifierConsumptions.length>0||preparation.configurations.some(row=>validateModifierGroups(JSON.parse(String(row.modifiers_json)),Number(row.product_id)).some(g=>g.choices.some(c=>(c.ingredients?.length??0)>0)));
 if(hasLinkedModifiers||hasMadeToOrder)validateModifierConsumptions(modifierConsumptions,profiles[0].id,ingredients,universal.universal_sales,universal.universal_sale_items,universal.stock_movements,hasMadeToOrder);
 const services=await readServiceRows(db,profiles[0].id),hasServices=services.length>0;
 if(hasServices){if(engine!=="universal")throw Error("Unexpected legacy services.");validateServiceRows(services,profiles[0].id,universal.universal_products,universal.selling_options,universal.stock_movements,[...ingredients,...madeToOrder,...batches.batch_tracking,...preparation.configurations,...variants.members]);}
 const refunds=await readRefundTables(db,profiles[0].id),hasRefunds=refunds.refunds.length>0||refunds.lines.length>0;
 if(hasRefunds){if(engine!=="universal")throw Error("Unexpected legacy refund records.");validateRefundTables(refunds,profiles[0].id,universal.universal_sales,universal.universal_sale_items,universal.stock_movements);}
 const serialInventory=await readSerialTables(db,profiles[0].id),deposits=await readDepositTables(db,profiles[0].id),hasSerials=serialInventory.configs.length>0||serialInventory.units.length>0,hasDeposits=deposits.issues.length>0||deposits.returns.length>0;
 if((hasSerials||hasDeposits)&&engine!=="universal")throw Error("Unexpected legacy serial or deposit records.");
 const barcodes=await readBarcodeRows(db,profiles[0].id),hasBarcodes=barcodes.length>0;
 if(hasBarcodes&&engine!=="universal")throw Error("Unexpected legacy barcodes.");
 const kitchenOrders=await readKitchenRows(db,profiles[0].id),hasKitchen=kitchenOrders.length>0;
 if(hasKitchen&&engine!=="universal")throw Error("Unexpected legacy kitchen orders.");
 const settlements=await readSettlementRows(db,profiles[0].id),hasSettlements=settlements.length>0;
 if(hasSettlements&&engine!=="universal")throw Error("Unexpected legacy settlement.");
 const warrantyClaims=await readWarrantyClaims(db,profiles[0].id),hasClaims=warrantyClaims.length>0;
 if(hasClaims&&engine!=="universal")throw Error("Unexpected legacy warranty claims.");
 const businessFeatures=await readBusinessFeatures(db,profiles[0].id);
 if(businessFeatures!==undefined&&engine!=="universal")throw Error("Unexpected legacy feature settings.");
 const purchasing=await readPurchasingTables(db,profiles[0].id),hasPurchasing=!!(purchasing.suppliers.length||purchasing.receipts.length);
 if(hasPurchasing){if(engine!=="universal")throw Error("Unexpected legacy purchasing records.");validatePurchasingTables(purchasing,profiles[0].id,universal.stock_movements);}
 const profit=await readProfitTables(db,profiles[0].id),hasProfit=!!(profit.saleCosts.length||profit.costAdditions.length||profit.expenses.length);
 if(hasProfit){if(engine!=="universal")throw Error("Unexpected legacy profit records.");validateProfitTables(profit,profiles[0].id,universal.universal_sale_items,universal.stock_movements,refunds.lines,preparation.production,purchasing.receipts);}
 const heldOrders=await readHeldBackup(db,profiles[0].id),hasHeld=heldOrders.length>0;
 if(hasHeld){if(engine!=="universal")throw Error("Unexpected legacy held orders.");validateHeldBackup(heldOrders,profiles[0].id,universal.universal_products.map(p=>({id:p.id})));}
 const register=await readRegisterTables(db,profiles[0].id),hasRegister=!!(register.sessions.length||register.movements.length);
 if(hasRegister){if(engine!=="universal")throw Error("Unexpected legacy register.");validateRegisterTables(register,profiles[0].id,universal.universal_sales,refunds.refunds,deposits.issues,deposits.returns);}
 const hasMeasured=universal.universal_products.some(p=>p.stock_unit==="millimeter"||p.stock_unit==="milliliter");
 const hasCanonical=universalNames.some(t=>universal[t].length);
 const {images,omitted}=await collectBackupImages({...tables,products:[...tables.products,...universal.universal_products]},readImage);
 return validateBackup({format:"unipos-backup",version:1,schemaVersion:engine==="universal"?(hasHeld?36:hasRegister?35:hasProfit?34:hasPurchasing?32:businessFeatures!==undefined?30:hasSettlements||hasClaims?28:hasKitchen?27:hasBarcodes?26:hasSerials||hasDeposits?25:hasRefunds?(refunds.lines.some(l=>l.returned_units!=null)?24:23):hasServices?22:hasMadeToOrder?21:hasLinkedModifiers?20:hasIngredients?19:hasPreparation?18:hasMeasured?17:hasBatches?16:hasVariants?15:13):hasCanonical?4:2,...(hasHeld?{heldOrders}:{}),...(hasRegister?{register}:{}),...(hasProfit?{profit}:{}),...(hasPurchasing?{purchasing}:{}),...(businessFeatures!==undefined?{businessFeatures}:{}),...(hasClaims?{warrantyClaims}:{}),...(hasSettlements?{settlements}:{}),...(hasKitchen?{kitchenOrders}:{}),...(hasBarcodes?{barcodes}:{}),...(hasSerials?{serialInventory}:{}),...(hasDeposits?{deposits}:{}),...(hasRefunds?{refunds:refunds.lines.some(l=>l.returned_units!=null)?refunds:{refunds:refunds.refunds,lines:refunds.lines.map(({returned_units,...row})=>row)}}:{}),...(hasServices?{services}:{}),...(hasMadeToOrder?{madeToOrder}:{}),...(hasLinkedModifiers||hasMadeToOrder?{modifierConsumptions,ingredients}:hasIngredients?{ingredients}:{}),...(hasPreparation?{preparation}:{}),...(hasBatches?{batches}:{}),...(hasVariants?{variants}:{}),...(engine==="universal"?{operationalEngine:"universal",catalogActivity}:{}),...(engine==="universal"||hasCanonical?{universal}:{}),createdAt:new Date().toISOString(),tables,images,omittedImages:omitted});
}
async function clearOperational(db:CheckoutDatabase,id:string){
 await db.runAsync("DELETE FROM held_orders WHERE business_id=?",[id]);
 // Device-local shortcuts must not point at a restored or replaced catalog.
 await deleteRegisterTables(db,id);
 await deleteProfitTables(db,id);
 await deletePurchasingTables(db,id);
 await db.runAsync("DELETE FROM business_features WHERE business_id=?",[id]);
 await db.runAsync("DELETE FROM pos_favorites WHERE business_id=?",[id]);
 await db.runAsync("DELETE FROM checkout_feedback WHERE business_id=?",[id]);
 await db.runAsync("DELETE FROM receipt_preferences WHERE business_id=?",[id]);
 await db.runAsync("DELETE FROM catalog_activity WHERE business_id=?",[id]);
 await db.runAsync("DELETE FROM legacy_checkout_receipts WHERE business_id=?",[id]);
 await deleteVariantTables(db,id);
 await deleteUniversalTables(db,id);
 for(const table of operational)await db.runAsync("DELETE FROM "+table+" WHERE business_id=?",[id]);
}
async function integrity(db:CheckoutDatabase){
 const checks=await db.getAllAsync<{integrity_check:string}>("PRAGMA integrity_check");
 if(checks.length!==1||checks[0].integrity_check!=="ok")throw Error("Recovery integrity validation failed.");
 if((await db.getAllAsync("PRAGMA foreign_key_check")).length)throw Error("Recovery relationship validation failed.");
}
export function backupEngine(b:Backup){return b.schemaVersion===6||b.schemaVersion===8||b.schemaVersion===13||b.schemaVersion===15||b.schemaVersion===16||b.schemaVersion===17||b.schemaVersion===18||b.schemaVersion===19||b.schemaVersion===20||b.schemaVersion===21||b.schemaVersion===22||b.schemaVersion===23||b.schemaVersion===24||b.schemaVersion===25||b.schemaVersion===26||b.schemaVersion===27||b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32||(b.schemaVersion===34||(b.schemaVersion===35||b.schemaVersion===36)))?"universal":"legacy";}
export function assertRestoreIdentity(b:Backup,current:Row[],businessId:string|null){
 const p=b.tables.business_profiles[0],engine=backupEngine(b);
 if(engine==="legacy"&&b.universal&&universalNames.some(t=>b.universal![t].length))throw Error("Staged canonical backup has no active engine identity; restore is unsafe.");
 if(businessId===null){if(current.length)throw Error("Fresh restore requires an unconfigured business.");return;}
 if(current.length!==1||current[0].id!==businessId||p.id!==businessId||current[0].template_id!==p.template_id||current[0].currency!==p.currency||current[0].operational_engine!==engine)throw Error("Business or operational engine mismatch. Cross-engine restore requires a separate recovery workflow.");
}

export async function replaceBusinessRecords(db:CheckoutDatabase,input:Backup,businessId:string|null,remap:ReadonlyMap<string,string>){
 const b=validateBackup(input),p=b.tables.business_profiles[0],s=b.tables.business_settings[0],target=String(p.id);
 const engine=backupEngine(b);
 if(engine==="legacy"&&b.universal&&universalNames.some(t=>b.universal![t].length))throw Error("Staged canonical backup has no active engine identity; restore is unsafe.");
 await assertNoPending(db);
 const current=await db.getAllAsync<Row>("SELECT id,template_id,currency,operational_engine FROM business_profiles");
 assertRestoreIdentity(b,current,businessId);
 const image=(uri:unknown)=>{if(typeof uri!=="string")return null;const targetUri=remap.get(uri);if(!targetUri)throw Error("Missing restored image mapping.");return targetUri;};
 for(const uri of Object.keys(b.images))image(uri);
 if(businessId===null){
  if(current.length)throw Error("Fresh restore requires an unconfigured business.");
  for(const table of [...names,...universalNames,...batchNames,"held_orders","cash_movements","cash_sessions","sale_costs","cost_additions","operating_expenses","purchase_receipts","suppliers","receipt_preferences","business_features","warranty_claims","checkout_settlements","kitchen_orders","product_barcodes","serial_configs","serial_units","container_deposits","container_returns","sale_refunds","sale_refund_lines","service_products","made_to_order_products","modifier_consumptions","ingredient_products","product_preparation","production_runs","catalog_activity","variant_members","variant_families"])if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM "+table))?.n)throw Error("Fresh restore requires an empty database.");
  await db.runAsync("INSERT INTO business_profiles(id,name,logo_uri,address,contact,template_id,currency,created_at) VALUES(?,?,?,?,?,?,?,?)",[target,p.name,image(p.logo_uri),p.address,p.contact,p.template_id,p.currency,p.created_at]);
  await db.runAsync("INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES(?,?,?,?)",[target,s.template_version,s.layout_id,s.appearance_json]);
 }else{
  if(current.length!==1||current[0].id!==businessId||target!==businessId||current[0].template_id!==p.template_id||current[0].currency!==p.currency||current[0].operational_engine!==engine)throw Error("Business or operational engine mismatch.");
  // Temporarily permit historical legacy record restoration inside this transaction only.
  await db.runAsync("UPDATE business_profiles SET operational_engine='legacy' WHERE id=?",[target]);
  await clearOperational(db,target);
  await db.runAsync("UPDATE business_profiles SET name=?,logo_uri=?,address=?,contact=?,created_at=? WHERE id=?",[p.name,image(p.logo_uri),p.address,p.contact,p.created_at,target]);
  await db.runAsync("UPDATE business_settings SET template_version=?,layout_id=?,appearance_json=? WHERE business_id=?",[s.template_version,s.layout_id,s.appearance_json,target]);
 }
 for(const table of ["business_categories","products","sales","sale_items","audit_logs"] as const){
  const cols=BACKUP_TABLES[table];
  await insertBoundRows(db,"INSERT INTO "+table+"("+cols.join(",")+") VALUES ",cols.length,b.tables[table].map(row=>cols.map(c=>c==="image_uri"?image(row[c]):row[c])));
 }
 if(engine==="universal"&&b.universal)await insertUniversalTables(db,target,{...b.universal,universal_products:b.universal.universal_products.map(row=>({...row,image_uri:image(row.image_uri)}))});
 if(b.purchasing)await insertPurchasingTables(db,b.purchasing);
 if(b.profit)await insertProfitTables(db,b.profit);
 if(b.register)await insertRegisterTables(db,b.register);
 if(b.heldOrders)await insertHeldBackup(db,b.heldOrders);
 if(b.variants)await insertVariantTables(db,b.variants);
 if(b.batches)await insertBatchTables(db,b.batches);
 if(b.ingredients)await insertIngredientRows(db,b.ingredients);
 if(b.modifierConsumptions)await insertModifierConsumptions(db,b.modifierConsumptions);
 if(b.preparation)await insertPreparationTables(db,b.preparation);
 if(b.madeToOrder)await insertMadeToOrderRows(db,b.madeToOrder);
 if(b.services)await insertServiceRows(db,b.services);
 if(b.refunds)await insertRefundTables(db,b.refunds);
 if(b.serialInventory)await insertSerialTables(db,b.serialInventory);
 if(b.deposits)await insertDepositTables(db,b.deposits);
 if(b.barcodes)await insertBarcodeRows(db,b.barcodes);
 if(b.kitchenOrders)await insertKitchenRows(db,b.kitchenOrders);
 if(b.settlements)await insertSettlementRows(db,b.settlements);
 if(b.warrantyClaims)await insertWarrantyClaims(db,b.warrantyClaims);
 if(b.businessFeatures!==undefined)await writeBusinessFeatures(db,target,b.businessFeatures);
 await insertBoundRows(db,"INSERT INTO catalog_activity("+CATALOG_ACTIVITY_COLUMNS.join(",")+") VALUES ",CATALOG_ACTIVITY_COLUMNS.length,(b.catalogActivity??[]).map(row=>CATALOG_ACTIVITY_COLUMNS.map(c=>row[c])));
 await db.runAsync("UPDATE business_profiles SET operational_engine=? WHERE id=?",[engine,target]);
 await integrity(db);
 if(JSON.stringify(await readHeldBackup(db,target))!==JSON.stringify(b.heldOrders??[]))throw Error("Held order recovery mismatch.");
 const restoredRegister=await readRegisterTables(db,target);
 validateRegisterTables(restoredRegister,target,b.universal?.universal_sales??[],b.refunds?.refunds??[],b.deposits?.issues??[],b.deposits?.returns??[]);
 if(restoredRegister.sessions.length!==(b.register?.sessions.length??0)||restoredRegister.movements.length!==(b.register?.movements.length??0))throw Error("Register recovery mismatch.");
 const restoredProfit=await readProfitTables(db,target);
 validateProfitTables(restoredProfit,target,b.universal?.universal_sale_items??[],b.universal?.stock_movements??[],b.refunds?.lines??[],b.preparation?.production??[],b.purchasing?.receipts??[]);
 if(restoredProfit.saleCosts.length!==(b.profit?.saleCosts.length??0)||restoredProfit.costAdditions.length!==(b.profit?.costAdditions.length??0)||restoredProfit.expenses.length!==(b.profit?.expenses.length??0))throw Error("Profit recovery mismatch.");
 const restoredPurchasing=await readPurchasingTables(db,target);
 validatePurchasingTables(restoredPurchasing,target,b.universal?.stock_movements??[]);
 if(restoredPurchasing.suppliers.length!==(b.purchasing?.suppliers.length??0)||restoredPurchasing.receipts.length!==(b.purchasing?.receipts.length??0))throw Error("Purchasing recovery count mismatch.");
 if(JSON.stringify(await readBusinessFeatures(db,target))!==JSON.stringify(b.businessFeatures))throw Error("Feature recovery mismatch.");
 // Verify row counts before committing; both legacy history and canonical records must survive.
 for(const table of names){const where=table==="business_profiles"?"id":"business_id";const n=(await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM "+table+" WHERE "+where+"=?",[target]))?.n;if(n!==b.tables[table].length)throw Error("Recovery row count mismatch: "+table);}
 for(const table of universalNames){const n=(await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM "+table+" WHERE business_id=?",[target]))?.n;if(n!==(b.universal?.[table].length??0))throw Error("Recovery row count mismatch: "+table);}
 if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM catalog_activity WHERE business_id=?",[target]))?.n!==(b.catalogActivity?.length??0))throw Error("Recovery catalog activity row count mismatch.");
 if(engine==="universal"){
  const tables=await readUniversalTables(db,target),saved=await readVariantTables(db,target);
  validateVariantTables(saved,target,tables.universal_products);
  const ingredientRows=validateIngredientRows(await readIngredientRows(db,target),target,tables.universal_products,tables.selling_options,tables.universal_sale_items);
  if(ingredientRows.length!==(b.ingredients?.length??0))throw Error("Ingredient recovery count mismatch.");
  const consumptions=validateModifierConsumptions(await readModifierConsumptions(db,target),target,ingredientRows,tables.universal_sales,tables.universal_sale_items,tables.stock_movements,b.schemaVersion===21||b.schemaVersion===22||b.schemaVersion===23||b.schemaVersion===24||b.schemaVersion===25||b.schemaVersion===26||b.schemaVersion===27||b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32||(b.schemaVersion===34||(b.schemaVersion===35||b.schemaVersion===36))));
  if(consumptions.length!==(b.modifierConsumptions?.length??0))throw Error("Modifier recovery count mismatch.");
  const refunded=validateRefundTables(await readRefundTables(db,target),target,tables.universal_sales,tables.universal_sale_items,tables.stock_movements);
  if(refunded.refunds.length!==(b.refunds?.refunds.length??0)||refunded.lines.length!==(b.refunds?.lines.length??0))throw Error("Refund recovery count mismatch.");
  const serviceRows=validateServiceRows(await readServiceRows(db,target),target,tables.universal_products,tables.selling_options,tables.stock_movements,[...ingredientRows,...(b.madeToOrder??[]),...(b.batches?.batch_tracking??[]),...(b.preparation?.configurations??[]),...(b.variants?.members??[])]);
  if(serviceRows.length!==(b.services?.length??0))throw Error("Service recovery count mismatch.");
  const madeRows=validateMadeToOrderRows(await readMadeToOrderRows(db,target),target,tables.universal_products,ingredientRows,b.preparation?.configurations??[],b.batches?.batch_tracking??[]);
  if(madeRows.length!==(b.madeToOrder?.length??0))throw Error("Made-to-order recovery count mismatch.");
  const serials=validateSerialTables(await readSerialTables(db,target),target,tables.universal_products,tables.selling_options,tables.universal_sale_items,tables.universal_sales,[...ingredientRows,...serviceRows,...madeRows,...(b.batches?.batch_tracking??[]),...(b.preparation?.configurations??[])],b.warrantyClaims??[]);
  if(validateWarrantyClaims(await readWarrantyClaims(db,target),target,serials.units,tables.stock_movements).length!==(b.warrantyClaims?.length??0))throw Error("Warranty recovery mismatch.");
  const deposits=validateDepositTables(await readDepositTables(db,target),target);
  if(serials.configs.length!==(b.serialInventory?.configs.length??0)||serials.units.length!==(b.serialInventory?.units.length??0)||deposits.issues.length!==(b.deposits?.issues.length??0)||deposits.returns.length!==(b.deposits?.returns.length??0))throw Error("Serial or deposit recovery mismatch.");
  const barcodeRows=validateBarcodeRows(await readBarcodeRows(db,target),target,tables.universal_products,ingredientRows);
  if(barcodeRows.length!==(b.barcodes?.length??0))throw Error("Barcode recovery count mismatch.");
  if(validateKitchenRows(await readKitchenRows(db,target),target,tables.universal_sales).length!==(b.kitchenOrders?.length??0))throw Error("Kitchen recovery mismatch.");
  if(validateSettlementRows(await readSettlementRows(db,target),target,tables.universal_sales,b.refunds,b.deposits).length!==(b.settlements?.length??0))throw Error("Settlement recovery mismatch.");
  const prepared=validatePreparationTables(await readPreparationTables(db,target),target,tables.universal_products,tables.stock_movements);
  if(prepared.configurations.length!==(b.preparation?.configurations.length??0)||prepared.production.length!==(b.preparation?.production.length??0))throw Error("Preparation recovery count mismatch.");
  const restoredBatches=validateBatchTables(await readBatchTables(db,target),target,tables.universal_products,tables.universal_sale_items);
  for(const name of batchNames)if(restoredBatches[name].length!==(b.batches?.[name].length??0))throw Error("Batch recovery count mismatch.");
  if(saved.families.length!==(b.variants?.families.length??0)||saved.members.length!==(b.variants?.members.length??0))throw Error("Variant recovery count mismatch.");
 }
}
export async function deleteBusinessRecords(db:CheckoutDatabase,id:string){
 await assertNoPending(db);
 const profiles=await db.getAllAsync<{id:string}>("SELECT id FROM business_profiles");
 if(profiles.length!==1||profiles[0].id!==id)throw Error("Business changed.");
 await db.runAsync("UPDATE business_profiles SET operational_engine='legacy' WHERE id=?",[id]);
 await clearOperational(db,id);
 await db.runAsync("DELETE FROM business_settings WHERE business_id=?",[id]);
 await db.execAsync("DROP TRIGGER protect_business_profile_delete");
 await db.runAsync("DELETE FROM business_profiles WHERE id=?",[id]);
 await db.execAsync("CREATE TRIGGER protect_business_profile_delete BEFORE DELETE ON business_profiles BEGIN SELECT RAISE(ABORT,'Business deletion is not supported'); END;");
 await integrity(db);
}
