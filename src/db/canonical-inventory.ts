import {stockRevision,type StockCount} from "./stocktaking";
import {stockCost,combinedCost,recordCostAddition} from "./profit-core";
import {saveSupplier,archiveSupplier,recordPurchase,type SupplierDraft,type PurchaseInput} from "./purchasing";
import {normalizeBarcodes,replaceProductBarcodes} from "./product-barcodes";
import {serialConfig,normalizeSerial} from "./serial-inventory";
import {isService} from "./service-products";
import {isMadeToOrder,setMadeToOrder} from "./made-to-order";
import {isIngredientOnly} from "./ingredient-inventory";
import {allocateStockLots} from "../domain/batch-allocation";
import {localDateKey} from "../features/pos/report-period";
import {planProduction,type Recipe,type ModifierGroup} from "../domain/preparation";
import {readPreparation,savePreparation} from "./preparation";
import {isBatchTracked,enableBatchTracking,addLot,deductLot,assertLotBalance} from "./batch-inventory";
import {buildVariantCombinations,buildVariantSkuDrafts,type VariantAxis,type VariantSkuInput} from "../templates/variant-drafts";
import {readBusinessCapabilities} from "./business-features";
import {catalogSnapshot,recordCatalogChange} from "./catalog-activity";
import {validDateKey} from "../features/pos/report-period";
import {validateRetailProduct,type RetailProductInput} from "../templates/retail-product";
import {buildRetailOptions} from "../templates/retail-options";
import {assertCatalogCapabilities} from "../templates/catalog-capabilities";
import type {CheckoutDatabase} from "./universal-checkout";
import {readEngine} from "./engine-selection";
import {isStockUnit,validateSellingOption,type SellingOption,type StockUnit} from "../domain/selling";
import {applyStockMovement,type MovementKind} from "../domain/stock-movement";
import {createWriteQueue} from "./write-queue";
export type CatalogDraft={barcodes?:readonly string[];service?:boolean;ingredientOnly?:boolean;sku:string;name:string;category:string;subcategory:string;imageUri:string|null;batchNumber?:string|null;expiryDate?:string|null;stockUnit:StockUnit;openingStock:number;lowStock:number;allowValueSale:boolean;options:readonly SellingOption[]};
type ProductRow={id:number;stock_unit:StockUnit;stock_units:number;archived:number;batch_number?:string|null;expiry_date?:string|null};
export function validateCatalogDraft(p:CatalogDraft){
 if(p.barcodes!==undefined){normalizeBarcodes(p.barcodes);if(p.ingredientOnly&&p.barcodes.length)throw Error("Ingredient-only stock cannot have cashier barcodes.");}
 if(p.expiryDate!==undefined&&p.expiryDate!==null&&!validDateKey(p.expiryDate))throw Error("Expiry must be a valid YYYY-MM-DD date.");
 if(!p.sku.trim()||!p.name.trim()||!p.category.trim()||p.category.trim().toLowerCase()==="all")throw Error("SKU, name and category are required.");
 if(!isStockUnit(p.stockUnit)||![p.openingStock,p.lowStock].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error("Invalid stock quantity.");
 if(p.service&&(p.openingStock!==0||p.lowStock!==0||p.ingredientOnly||p.batchNumber||p.expiryDate))throw Error("Services cannot hold inventory.");
 if((!p.ingredientOnly&&!p.options.length)||p.ingredientOnly&&(p.options.length>0||p.allowValueSale)||new Set(p.options.map(o=>o.id)).size!==p.options.length)throw Error("At least one unique selling option is required.");
 for(const o of p.options){validateSellingOption(o);if(o.stockUnit!==p.stockUnit)throw Error("Selling option unit mismatch.");}
 if(p.allowValueSale&&(p.stockUnit!=="gram"||!p.options.some(o=>o.id==="kilo"&&o.stockPerOption===1000)))throw Error("Value selling requires a kilo option.");
}
/** Exclusively owned connection; share the returned instance within a business session. */
export function createCanonicalInventory(db:CheckoutDatabase,enqueue=createWriteQueue()){
 async function transaction<T>(businessId:string,action:()=>Promise<T>):Promise<T>{
  return enqueue(async()=>{
   await db.execAsync("BEGIN IMMEDIATE");
   try{if(await readEngine(db,businessId)!=="universal")throw Error("Universal inventory is not active.");
    if(await db.getFirstAsync("SELECT business_id FROM pending_checkouts WHERE business_id=?",[businessId]))throw Error("Resolve the pending checkout before changing inventory.");
    const result=await action();await db.execAsync("COMMIT");return result;
   }catch(e){try{await db.execAsync("ROLLBACK");}catch{/* original failure */}throw e;}
  });
 }
 async function getProduct(businessId:string,id:number){
  const p=await db.getFirstAsync<ProductRow>("SELECT id,stock_unit,stock_units,archived,batch_number,expiry_date FROM universal_products WHERE business_id=? AND id=?",[businessId,id]);
  if(!p||p.archived)throw Error("Product unavailable.");return p;
 }
 async function category(businessId:string,name:string){
  await db.runAsync("INSERT OR IGNORE INTO business_categories(business_id,name) VALUES(?,?)",[businessId,name.trim()]);
  const row=await db.getFirstAsync<{name:string}>("SELECT name FROM business_categories WHERE business_id=? AND name=? COLLATE NOCASE",[businessId,name.trim()]);
  if(!row)throw Error("Category unavailable.");return row.name;
 }
 async function options(businessId:string,id:number,values:readonly SellingOption[]){
  for(const o of values)await db.runAsync("INSERT INTO selling_options(business_id,product_id,id,label,stock_unit,stock_per_option,price_centavos,quantity_scale) VALUES(?,?,?,?,?,?,?,?)",[businessId,id,o.id,o.label,o.stockUnit,o.stockPerOption,o.priceCentavos,o.quantityScale]);
 }
 async function movement(businessId:string,p:ProductRow,kind:MovementKind,delta:number,reference:string,lotHandled=false,serialHandled=false){
  if(!serialHandled&&await serialConfig(db,businessId,p.id))throw Error("Use serial inventory to receive stock.");
  if(await isService(db,businessId,p.id))throw Error("Services do not hold inventory.");
  if(await isMadeToOrder(db,businessId,p.id))throw Error("Made-to-order products do not hold finished stock.");
  if(!lotHandled&&await isBatchTracked(db,businessId,p.id))throw Error("Use batch stock management for this product.");
  if((reference.trim().startsWith("PROD-")||reference.trim().startsWith("ADDON-")||reference.trim().startsWith("PREP-")||reference.trim().startsWith("REFUND-")||reference.trim().startsWith("WARRANTY-"))&&!lotHandled)throw Error("Production and add-on references are reserved.");
  const next=applyStockMovement(p.stock_units,{businessId,productId:p.id,unit:p.stock_unit,kind,delta,reference});
  await db.runAsync("UPDATE universal_products SET stock_units=? WHERE business_id=? AND id=?",[next,businessId,p.id]);
  await db.runAsync("INSERT INTO stock_movements(business_id,product_id,stock_unit,kind,delta,balance_after,reference) VALUES(?,?,?,?,?,?,?)",[businessId,p.id,p.stock_unit,kind,delta,next,reference]);return next;
 }
 async function insertProduct(businessId:string,p:CatalogDraft,reference:string){
    const id=(await db.getFirstAsync<{id:number}>("SELECT COALESCE(MAX(id),0)+1 id FROM universal_products WHERE business_id=?",[businessId]))?.id??1;
    if(!Number.isSafeInteger(id)||id<=0)throw Error("Product ID exhausted.");
    const cat=await category(businessId,p.category);
    await db.runAsync("INSERT INTO universal_products(business_id,id,sku,name,category,subcategory,image_uri,stock_unit,stock_units,low_stock_units,allow_value_sale,batch_number,expiry_date) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",[businessId,id,p.sku.trim(),p.name.trim(),cat,p.subcategory.trim(),p.imageUri,p.stockUnit,0,p.lowStock,p.allowValueSale?1:0,p.batchNumber?.trim()||null,p.expiryDate??null]);
    await options(businessId,id,p.options);
    if(p.barcodes!==undefined)await replaceProductBarcodes(db,businessId,id,p.barcodes);
    if(p.service)await db.runAsync("INSERT INTO service_products(business_id,product_id) VALUES(?,?)",[businessId,id]);
    if(p.ingredientOnly)await db.runAsync("INSERT INTO ingredient_products(business_id,product_id) VALUES(?,?)",[businessId,id]);
    if(p.openingStock>0)await movement(businessId,{id,stock_unit:p.stockUnit,stock_units:0,archived:0},"opening",p.openingStock,"product-"+id);
    await recordCatalogChange(db,businessId,id,null,reference);
    return id;
 }
 return {
  saveSupplier(businessId:string,id:number|null,draft:SupplierDraft){const copy={...draft};return transaction(businessId,()=>saveSupplier(db,businessId,id,copy));},
  archiveSupplier(businessId:string,id:number,archived:boolean){return transaction(businessId,()=>archiveSupplier(db,businessId,id,archived));},
  importAgriVet(businessId:string,input:readonly CatalogDraft[],mode:"add"|"update"){
   if(mode!=="add"&&mode!=="update")throw Error("Invalid CSV import mode.");
   const rows=input.map(p=>({...p,options:p.options.map(o=>({...o}))}));
   if(!rows.length||rows.length>5000)throw Error("CSV must contain 1 to 5000 products.");
   const seen=new Set<string>();
   for(const p of rows){validateCatalogDraft(p);if(p.barcodes!==undefined)throw Error("Manage barcodes in product editor, not CSV.");const key=p.sku.trim().toLowerCase();if(seen.has(key))throw Error("Duplicate SKU.");seen.add(key);}
   return transaction(businessId,async()=>{
    const caps=await readBusinessCapabilities(db,businessId);for(const p of rows)assertCatalogCapabilities(caps,p);
    let next=(await db.getFirstAsync<{id:number}>("SELECT COALESCE(MAX(id),0)+1 id FROM universal_products WHERE business_id=?",[businessId]))?.id??1;
    for(const p of rows){
     const old=await db.getFirstAsync<ProductRow>("SELECT id,stock_unit,stock_units,archived FROM universal_products WHERE business_id=? AND sku=? COLLATE NOCASE",[businessId,p.sku.trim()]);
     if(mode==="add"&&old)throw Error("SKU already exists: "+p.sku);
     if(mode==="update"&&(!old||old.archived||old.stock_unit!=="gram"))throw Error("Active SKU not found: "+p.sku);
     const cat=await category(businessId,p.category);
     if(old){
      const before=await catalogSnapshot(db,businessId,old.id);
      await db.runAsync("UPDATE universal_products SET name=?,category=?,subcategory=?,low_stock_units=?,allow_value_sale=?,batch_number=?,expiry_date=? WHERE business_id=? AND id=?",[p.name.trim(),cat,p.subcategory.trim(),p.lowStock,p.allowValueSale?1:0,p.batchNumber??null,p.expiryDate??null,businessId,old.id]);
      await db.runAsync("DELETE FROM selling_options WHERE business_id=? AND product_id=?",[businessId,old.id]);await options(businessId,old.id,p.options);
      const delta=p.openingStock-old.stock_units;if(delta)await movement(businessId,old,"adjustment",delta,"CSV stock count");
      await recordCatalogChange(db,businessId,old.id,before,"CSV update");
     }else{
      if(!Number.isSafeInteger(next)||next<=0)throw Error("Product ID exhausted.");
      const id=next++;
      await db.runAsync("INSERT INTO universal_products(business_id,id,sku,name,category,subcategory,stock_unit,stock_units,low_stock_units,allow_value_sale,batch_number,expiry_date) VALUES(?,?,?,?,?,?,'gram',0,?,?,?,?)",[businessId,id,p.sku.trim(),p.name.trim(),cat,p.subcategory.trim(),p.lowStock,p.allowValueSale?1:0,p.batchNumber??null,p.expiryDate??null]);
      await options(businessId,id,p.options);
      if(p.openingStock)await movement(businessId,{id,stock_unit:"gram",stock_units:0,archived:0},"opening",p.openingStock,"CSV opening stock");
      await recordCatalogChange(db,businessId,id,null,"CSV add");
     }
    }
    return rows.length;
   });
  },
  importRetail(businessId:string,input:readonly RetailProductInput[],mode:"add"|"update"){
   if(mode!=="add"&&mode!=="update")throw Error("Invalid CSV import mode.");
   const rows=input.map(p=>({...p}));if(!rows.length||rows.length>5000)throw Error("CSV must contain 1 to 5000 products.");
   const seen=new Set<string>();
   for(const p of rows){validateRetailProduct(p);buildRetailOptions(p.unitPriceCentavos,[]);const key=p.sku.trim().toLowerCase();if(seen.has(key))throw Error("Duplicate SKU.");seen.add(key);}
   return transaction(businessId,async()=>{
    const profile=await db.getFirstAsync<{template_id:string}>("SELECT template_id FROM business_profiles WHERE id=?",[businessId]);
    if(!profile||!(await readBusinessCapabilities(db,businessId)).stockUnits.includes("piece"))throw Error("Piece import requires piece inventory.");
    for(const p of rows)assertCatalogCapabilities(await readBusinessCapabilities(db,businessId),{stockUnit:"piece",options:buildRetailOptions(p.unitPriceCentavos,[]),allowValueSale:false,batchNumber:p.batchNumber,expiryDate:p.expiryDate});
    let next=(await db.getFirstAsync<{id:number}>("SELECT COALESCE(MAX(id),0)+1 id FROM universal_products WHERE business_id=?",[businessId]))?.id??1;
    for(const p of rows){
     const old=await db.getFirstAsync<ProductRow>("SELECT id,stock_unit,stock_units,archived FROM universal_products WHERE business_id=? AND sku=? COLLATE NOCASE",[businessId,p.sku.trim()]);
     if(mode==="add"&&old)throw Error("SKU already exists: "+p.sku);
     if(mode==="update"&&(!old||old.archived||old.stock_unit!=="piece"))throw Error("Active SKU not found: "+p.sku);
     if(old&&(await serialConfig(db,businessId,old.id)||await isService(db,businessId,old.id)||await isMadeToOrder(db,businessId,old.id)||await isIngredientOnly(db,businessId,old.id)))throw Error("Use ingredient inventory to update "+p.sku);
     const cat=await category(businessId,p.category);
     if(old){
      const before=await catalogSnapshot(db,businessId,old.id);
      await db.runAsync("UPDATE universal_products SET name=?,category=?,subcategory=?,low_stock_units=?,batch_number=CASE WHEN ?=1 THEN ? ELSE batch_number END,expiry_date=CASE WHEN ?=1 THEN ? ELSE expiry_date END WHERE business_id=? AND id=?",[p.name.trim(),cat,p.subcategory.trim(),p.lowStockPieces,p.batchNumber===undefined?0:1,p.batchNumber?.trim()||null,p.expiryDate===undefined?0:1,p.expiryDate??null,businessId,old.id]);
      if(!(await db.getFirstAsync("SELECT id FROM selling_options WHERE business_id=? AND product_id=? AND id='piece' AND stock_per_option=1 AND stock_unit='piece' AND quantity_scale=1",[businessId,old.id])))throw Error("Missing piece option: "+p.sku);
      await db.runAsync("UPDATE selling_options SET price_centavos=? WHERE business_id=? AND product_id=? AND id='piece'",[p.unitPriceCentavos,businessId,old.id]);
      const delta=p.stockPieces-old.stock_units;if(delta)await movement(businessId,old,"adjustment",delta,"CSV stock count");
      await recordCatalogChange(db,businessId,old.id,before,"CSV update");
     }else{
      if(!Number.isSafeInteger(next)||next<=0)throw Error("Product ID exhausted.");
      const id=next++;
      await db.runAsync("INSERT INTO universal_products(business_id,id,sku,name,category,subcategory,stock_unit,stock_units,low_stock_units,batch_number,expiry_date) VALUES(?,?,?,?,?,?,'piece',0,?,?,?)",[businessId,id,p.sku.trim(),p.name.trim(),cat,p.subcategory.trim(),p.lowStockPieces,p.batchNumber?.trim()||null,p.expiryDate??null]);
      await options(businessId,id,buildRetailOptions(p.unitPriceCentavos,[]));
      if(p.stockPieces)await movement(businessId,{id,stock_unit:"piece",stock_units:0,archived:0},"opening",p.stockPieces,"CSV opening stock");
      await recordCatalogChange(db,businessId,id,null,"CSV add");
     }
    }
    return rows.length;
   });
  },
  create(businessId:string,draft:CatalogDraft){
   const p={...draft,barcodes:draft.barcodes===undefined?undefined:normalizeBarcodes(draft.barcodes),options:draft.options.map(o=>({...o}))};validateCatalogDraft(p);
   return transaction(businessId,async()=>{
    const profile=await db.getFirstAsync<{template_id:string}>("SELECT template_id FROM business_profiles WHERE id=?",[businessId]);
    if(!profile)throw Error("Business unavailable.");
    assertCatalogCapabilities(await readBusinessCapabilities(db,businessId),p);
    return insertProduct(businessId,p,"Manual creation");
   });
  },
  createVariantFamily(businessId:string,parent:{name:string;category:string;subcategory?:string;imageUri?:string|null},axes:readonly VariantAxis[],inputs:Readonly<Record<string,VariantSkuInput>>){
   const combinations=buildVariantCombinations(axes),name=parent.name.trim(),drafts=buildVariantSkuDrafts({...parent,name},combinations,inputs);
   for(const p of drafts)validateCatalogDraft(p);
   return transaction(businessId,async()=>{
    const profile=await db.getFirstAsync<{template_id:string}>("SELECT template_id FROM business_profiles WHERE id=?",[businessId]);
    if(!profile||!(await readBusinessCapabilities(db,businessId)).variants)throw Error("Variants are unavailable for this template.");
    for(const p of drafts)assertCatalogCapabilities(await readBusinessCapabilities(db,businessId),p);
    const familyId=(await db.getFirstAsync<{id:number}>("SELECT COALESCE(MAX(id),0)+1 id FROM variant_families WHERE business_id=?",[businessId]))?.id??1;
    if(!Number.isSafeInteger(familyId)||familyId<=0)throw Error("Variant family ID exhausted.");
    await db.runAsync("INSERT INTO variant_families(business_id,id,name) VALUES(?,?,?)",[businessId,familyId,name]);
    const productIds:number[]=[];
    for(const [i,p] of drafts.entries()){
     const id=await insertProduct(businessId,p,"Variant family creation");
     const v=combinations[i];await db.runAsync("INSERT INTO variant_members(business_id,family_id,product_id,variant_key,attributes_json) VALUES(?,?,?,?,?)",[businessId,familyId,id,v.key,JSON.stringify(v.attributes)]);
     productIds.push(id);
    }
    return {familyId,productIds};
   });
  },
  edit(businessId:string,id:number,draft:CatalogDraft){
   const p={...draft,barcodes:draft.barcodes===undefined?undefined:normalizeBarcodes(draft.barcodes),options:draft.options.map(o=>({...o}))};validateCatalogDraft(p);
   return transaction(businessId,async()=>{
    const old=await getProduct(businessId,id);if(await serialConfig(db,businessId,id)&&(p.batchNumber||p.expiryDate||p.options.length!==1||p.options[0].id!=="piece"||p.options[0].stockPerOption!==1||p.options[0].quantityScale!==1))throw Error("Serial products require individual pieces without batch metadata.");if(old.stock_unit!==p.stockUnit)throw Error("Inventory unit cannot change.");
    if(await isService(db,businessId,id)!==!!p.service||await isIngredientOnly(db,businessId,id)!==!!p.ingredientOnly)throw Error("Product role cannot change after creation.");
    const before=await catalogSnapshot(db,businessId,id);
    const profile=await db.getFirstAsync<{template_id:string}>("SELECT template_id FROM business_profiles WHERE id=?",[businessId]);
    if(!profile)throw Error("Business unavailable.");
    assertCatalogCapabilities(await readBusinessCapabilities(db,businessId),p);
    const cat=await category(businessId,p.category);
    await db.runAsync("UPDATE universal_products SET sku=?,name=?,category=?,subcategory=?,image_uri=?,low_stock_units=?,allow_value_sale=?,batch_number=?,expiry_date=? WHERE business_id=? AND id=?",[p.sku.trim(),p.name.trim(),cat,p.subcategory.trim(),p.imageUri,p.lowStock,p.allowValueSale?1:0,p.batchNumber===undefined?old.batch_number??null:p.batchNumber?.trim()||null,p.expiryDate===undefined?old.expiry_date??null:p.expiryDate,businessId,id]);
    await db.runAsync("DELETE FROM selling_options WHERE business_id=? AND product_id=?",[businessId,id]);await options(businessId,id,p.options);
    if(p.barcodes!==undefined)await replaceProductBarcodes(db,businessId,id,p.barcodes);
    await recordCatalogChange(db,businessId,id,before,"Manual edit");
   });
  },
  enrollSerials(businessId:string,id:number,values:readonly string[],days:number){
   const serials=values.map(normalizeSerial);
   if(!Number.isSafeInteger(days)||days<0||days>3650||serials.length>5000||new Set(serials).size!==serials.length)throw Error("Invalid serial enrollment.");
   return transaction(businessId,async()=>{if(!(await readBusinessCapabilities(db,businessId)).serials)throw Error("Serial tracking is disabled.");const p=await getProduct(businessId,id),opts=await db.getAllAsync<{id:string;stock_per_option:number;quantity_scale:number}>("SELECT id,stock_per_option,quantity_scale FROM selling_options WHERE business_id=? AND product_id=?",[businessId,id]);
    if(p.stock_unit!=="piece"||p.batch_number||p.expiry_date||serials.length!==p.stock_units||await serialConfig(db,businessId,id)||await isService(db,businessId,id)||await isIngredientOnly(db,businessId,id)||await isMadeToOrder(db,businessId,id)||await isBatchTracked(db,businessId,id)||await db.getFirstAsync("SELECT product_id FROM product_preparation WHERE business_id=? AND product_id=?",[businessId,id])||opts.length!==1||opts[0].id!=="piece"||opts[0].stock_per_option!==1||opts[0].quantity_scale!==1)throw Error("Serial tracking requires individual ordinary pieces and exactly one serial per existing unit.");
    await db.runAsync("INSERT INTO serial_configs(business_id,product_id,warranty_days) VALUES(?,?,?)",[businessId,id,days]);for(const serial of serials)await db.runAsync("INSERT INTO serial_units(business_id,product_id,serial) VALUES(?,?,?)",[businessId,id,serial]);});
  },
  receiveSerials(businessId:string,id:number,values:readonly string[],purchase?:PurchaseInput){const details=purchase?{...purchase}:undefined;const serials=values.map(normalizeSerial);if(!serials.length||serials.length>5000||new Set(serials).size!==serials.length)throw Error("Enter distinct serial numbers.");return transaction(businessId,async()=>{const p=await getProduct(businessId,id);if(!await serialConfig(db,businessId,id))throw Error("Enable serial tracking first.");for(const serial of serials)await db.runAsync("INSERT INTO serial_units(business_id,product_id,serial) VALUES(?,?,?)",[businessId,id,serial]);const next=await movement(businessId,p,"restock",serials.length,"Serial receipt",false,true);await recordPurchase(db,businessId,id,details);return next;});},
  saveRecipe(businessId:string,id:number,recipe:Recipe|null,madeToOrder?:boolean){
   const input=recipe?JSON.parse(JSON.stringify(recipe)) as Recipe:null;
   return transaction(businessId,async()=>{
    const profile=await db.getFirstAsync<{template_id:string}>("SELECT template_id FROM business_profiles WHERE id=?",[businessId]);
    if(!profile||!(await readBusinessCapabilities(db,businessId)).recipeInventory)throw Error("Recipes are unavailable for this template.");
    const previous=await readPreparation(db,businessId,id);
    await savePreparation(db,businessId,id,input,previous.modifiers);
    await setMadeToOrder(db,businessId,id,madeToOrder??previous.madeToOrder,input);
   });
  },
  saveModifiers(businessId:string,id:number,groups:readonly ModifierGroup[]){
   const input=JSON.parse(JSON.stringify(groups)) as ModifierGroup[];
   return transaction(businessId,async()=>{
    const profile=await db.getFirstAsync<{template_id:string}>("SELECT template_id FROM business_profiles WHERE id=?",[businessId]);
    if(!profile||!(await readBusinessCapabilities(db,businessId)).modifiers)throw Error("Checkout modifiers are not enabled for this template.");
    if(input.some(g=>g.choices.some(c=>c.ingredients?.length))&&!(await readBusinessCapabilities(db,businessId)).recipeInventory)throw Error("Ingredient-linked modifiers require recipes.");
    const previous=await readPreparation(db,businessId,id);
    await savePreparation(db,businessId,id,previous.recipe,input);
   });
  },
  produce(businessId:string,id:number,quantity:number,outputBatch?:{number:string;expiry:string|null}){
   const batch=outputBatch?{...outputBatch}:undefined;
   return transaction(businessId,async()=>{
    const profile=await db.getFirstAsync<{template_id:string}>("SELECT template_id FROM business_profiles WHERE id=?",[businessId]);
    if(!profile||!(await readBusinessCapabilities(db,businessId)).recipeInventory)throw Error("Production unavailable.");
    const output=await getProduct(businessId,id),config=await readPreparation(db,businessId,id);
    if(config.madeToOrder)throw Error("Made-to-order recipes are consumed at checkout, not production.");
    if(output.stock_unit!=="piece"||!config.recipe)throw Error("Save a finished-product recipe first.");
    const plan=planProduction(id,config.recipe,quantity);
    const tracked=await isBatchTracked(db,businessId,id);
    if(tracked!==!!batch)throw Error(tracked?"Enter the output batch number and expiry.":"Enable batch tracking before receiving a production batch.");
    const runId=(await db.getFirstAsync<{id:number}>("SELECT COALESCE(MAX(id),0)+1 id FROM production_runs WHERE business_id=?",[businessId]))?.id??1;
    if(!Number.isSafeInteger(runId)||runId<=0)throw Error("Production sequence exhausted.");
    const reference="PROD-"+runId;
    if(await db.getFirstAsync("SELECT id FROM stock_movements WHERE business_id=? AND reference=?",[businessId,reference]))throw Error("Production reference already exists.");
    const today=localDateKey(new Date());
    if(batch?.expiry&&( !validDateKey(batch.expiry)||batch.expiry<today))throw Error("Finished-product expiry must be current or future.");
    const ingredientCosts:(number|null)[]=[];
    for(const i of plan.ingredients){
     ingredientCosts.push(await stockCost(db,businessId,i.productId,i.quantity));
     const ingredient=await getProduct(businessId,i.productId);
     if(await isBatchTracked(db,businessId,i.productId)){
      const lots=await assertLotBalance(db,businessId,i.productId,ingredient.stock_units);
      const allocated=allocateStockLots(lots.map(l=>({id:String(l.id),quantity:l.quantity,expiryDate:l.expiry_date,receivedAt:l.received_at})),i.quantity,today);
      for(const lot of allocated)await deductLot(db,businessId,i.productId,Number(lot.lotId),lot.quantity,"deduction",reference);
      await assertLotBalance(db,businessId,i.productId,ingredient.stock_units-i.quantity);
     }else if(ingredient.expiry_date&&ingredient.expiry_date<today)throw Error("Ingredient has expired.");
     await movement(businessId,ingredient,"adjustment",-i.quantity,reference,true);
    }
    if(tracked&&batch){await assertLotBalance(db,businessId,id,output.stock_units);await addLot(db,businessId,id,quantity,batch.number,batch.expiry,"restock",reference);}
    const balance=await movement(businessId,output,"restock",quantity,reference,true);
    await recordCostAddition(db,businessId,id,combinedCost(ingredientCosts));
    if(tracked)await assertLotBalance(db,businessId,id,balance);
    await db.runAsync("INSERT INTO production_runs(business_id,id,product_id,quantity,ingredients_json,reference) VALUES(?,?,?,?,?,?)",[businessId,runId,id,quantity,JSON.stringify(plan.ingredients),reference]);
    return {id:runId,reference,balance};
   });
  },
  enableBatches(businessId:string,id:number){
   return transaction(businessId,async()=>{
    const p=await getProduct(businessId,id),profile=await db.getFirstAsync<{template_id:string}>("SELECT template_id FROM business_profiles WHERE id=?",[businessId]);
    if(!profile||!(await readBusinessCapabilities(db,businessId)).batchExpiry)throw Error("Batch tracking is unavailable for this template.");
    if(await isService(db,businessId,id)||await isMadeToOrder(db,businessId,id))throw Error("Non-stock products cannot track finished batches.");
    if(await serialConfig(db,businessId,id))throw Error("Serial products cannot track batches.");
    await enableBatchTracking(db,businessId,id,p.stock_units);
   });
  },
  receiveBatch(businessId:string,id:number,quantity:number,batchNumber:string,expiryDate:string|null,reference:string,purchase?:PurchaseInput){
   const details=purchase?{...purchase}:undefined;
   if((reference.trim().startsWith("PROD-")||reference.trim().startsWith("ADDON-")||reference.trim().startsWith("PREP-")||reference.trim().startsWith("REFUND-")||reference.trim().startsWith("WARRANTY-")))throw Error("Production and add-on references are reserved.");
   return transaction(businessId,async()=>{
    const p=await getProduct(businessId,id);if(!await isBatchTracked(db,businessId,id))throw Error("Enable batch tracking first.");
    await assertLotBalance(db,businessId,id,p.stock_units);
    await addLot(db,businessId,id,quantity,batchNumber,expiryDate,"restock",reference);
    const next=await movement(businessId,p,"restock",quantity,reference,true);
    await recordPurchase(db,businessId,id,details);
    await assertLotBalance(db,businessId,id,next);return next;
   });
  },
  deductBatch(businessId:string,id:number,lotId:number,quantity:number,kind:"adjustment"|"damage",reference:string){
   if((reference.trim().startsWith("PROD-")||reference.trim().startsWith("ADDON-")||reference.trim().startsWith("PREP-")||reference.trim().startsWith("REFUND-")||reference.trim().startsWith("WARRANTY-")))throw Error("Production and add-on references are reserved.");
   return transaction(businessId,async()=>{
    const p=await getProduct(businessId,id);if(!await isBatchTracked(db,businessId,id)||!["adjustment","damage"].includes(kind))throw Error("Invalid batch deduction.");
    await assertLotBalance(db,businessId,id,p.stock_units);
    await deductLot(db,businessId,id,lotId,quantity,kind==="damage"?"damage":"deduction",reference);
    const next=await movement(businessId,p,kind,-quantity,reference,true);
    await assertLotBalance(db,businessId,id,next);return next;
   });
  },
  reconcileStock(businessId:string,revision:number,counts:readonly StockCount[],reason:string){
   const rows=counts.map(r=>({...r})),note=reason.trim();
   return transaction(businessId,async()=>{
    if(!Number.isSafeInteger(revision)||revision<0||!note||note.length>240||!rows.length||rows.length>500)throw Error("Enter a reason (up to 240 characters) and 1–500 counted rows.");
    if(await stockRevision(db,businessId)!==revision)throw Error("Inventory changed since the count started. Reload and recount.");
    const seen=new Set<string>();
    for(const r of rows){
     const key=r.productId+":"+(r.lotId??"product");
     if(!Number.isSafeInteger(r.productId)||r.productId<=0||r.lotId!==undefined&&(!Number.isSafeInteger(r.lotId)||r.lotId<=0)||!isStockUnit(r.unit)||![r.expected,r.counted].every(n=>Number.isSafeInteger(n)&&n>=0)||seen.has(key))throw Error("Invalid or duplicate count.");
     seen.add(key);
     const p=await getProduct(businessId,r.productId);
     if(p.stock_unit!==r.unit||await isService(db,businessId,p.id)||await isMadeToOrder(db,businessId,p.id)||await serialConfig(db,businessId,p.id))throw Error("Product requires a different inventory workflow.");
     if(await isBatchTracked(db,businessId,p.id)){
      if(r.lotId===undefined)throw Error("Count each batch separately.");
      const lot=(await assertLotBalance(db,businessId,p.id,p.stock_units)).find(l=>l.id===r.lotId);
      if(!lot||lot.quantity!==r.expected)throw Error("Batch changed. Reload and recount.");
      if(r.counted>r.expected&&!lot.batch_number)throw Error("Surplus with unknown batch identity must be received in batch management.");
     }else if(r.lotId!==undefined||p.stock_units!==r.expected)throw Error("Stock changed. Reload and recount.");
    }
    const token=(await db.getFirstAsync<{token:string}>("SELECT lower(hex(randomblob(16))) token"))?.token;
    if(!token)throw Error("Cannot create stocktake reference.");
    const reference="STOCKTAKE-"+token+" · "+note;
    let changed=0;
    // Apply deductions before additions, preserving lot and aggregate balances after every write.
    for(const r of [...rows].sort((a,b)=>Number(a.counted>a.expected)-Number(b.counted>b.expected))){
     const delta=r.counted-r.expected;if(!delta)continue;
     const p=await getProduct(businessId,r.productId);
     if(r.lotId!==undefined){
      const lot=(await assertLotBalance(db,businessId,p.id,p.stock_units)).find(l=>l.id===r.lotId)!;
      const ref=reference+" · Lot #"+lot.id+" · counted "+r.counted+" "+r.unit;
      if(delta<0)await deductLot(db,businessId,p.id,lot.id,-delta,"deduction",ref);
      else await addLot(db,businessId,p.id,delta,lot.batch_number,lot.expiry_date,"restock",ref);
      const next=await movement(businessId,p,"adjustment",delta,ref,true);
      await assertLotBalance(db,businessId,p.id,next);
     }else await movement(businessId,p,"adjustment",delta,reference+" · counted "+r.counted+" "+r.unit);
     changed++;
    }
    return {changed,reference};
   });
  },
  adjust(businessId:string,id:number,kind:"restock"|"adjustment"|"damage",delta:number,reference:string,purchase?:PurchaseInput){
   const details=purchase?{...purchase}:undefined;
   return transaction(businessId,async()=>{if(!["restock","adjustment","damage"].includes(kind))throw Error("Invalid adjustment type.");if(details&&kind!=="restock")throw Error("Purchase details require a restock.");const next=await movement(businessId,await getProduct(businessId,id),kind,delta,reference);await recordPurchase(db,businessId,id,details);return next;});
  },
  archive(businessId:string,id:number){
   return transaction(businessId,async()=>{const p=await getProduct(businessId,id);if(p.stock_units!==0)throw Error("Reconcile remaining stock before archiving.");const before=await catalogSnapshot(db,businessId,id);await db.runAsync("UPDATE universal_products SET archived=1 WHERE business_id=? AND id=?",[businessId,id]);await recordCatalogChange(db,businessId,id,before,"Manual archive");});
  }
 };
}
