import {validatePurchasingTables,type PurchasingTables} from "./purchasing";
import {validateWarrantyClaims} from "./warranty-claims";
import {validateSettlementRows} from "./checkout-settlement";
import {validateKitchenRows} from "./kitchen-orders";
import {validateBarcodeRows} from "./product-barcodes";
import {validateSerialTables,type SerialTables} from "./serial-inventory";
import {validateDepositTables,type DepositTables} from "./container-deposits";
import {validateRefundTables,type RefundTables} from "./sale-refunds";
import {validateServiceRows} from "./service-products";
import {validateMadeToOrderRows} from "./made-to-order";
import {validateModifierConsumptions} from "./modifier-consumption";
import {validateModifierGroups} from "../domain/preparation";
import {validateIngredientRows} from "./ingredient-inventory";
import {validatePreparationTables,type PreparationTables} from "./preparation";
import type {StockUnit} from "../domain/selling";
import {validateBatchTables,type BatchTables} from "./batch-inventory";
import {validateVariantTables,type VariantTables} from "./variant-family";
import {resolveBusinessCapabilities,validateBusinessFeatures,type BusinessFeatures} from "../templates/business-features";
import {validateCatalogActivity} from "./catalog-activity";
import {isPieceTemplate} from "../templates/types";
import {assertCatalogCapabilities} from "../templates/catalog-capabilities";
import type {SellingOption} from "../domain/selling";
import {validateUniversalTables,type UniversalBackupTables} from "./universal-backup";
import { validateAppearance } from "../theme/custom";
export const BACKUP_TABLES = {
 business_profiles:["id","name","logo_uri","address","contact","template_id","currency","created_at"],
 business_settings:["business_id","template_version","layout_id","appearance_json"],
 business_categories:["id","business_id","name"],
 products:["id","sku","name","category","subcategory","price_per_kg","sack_kg","sack_price","allow_peso_sale","stock_qty","low_stock_threshold","image_uri","batch_number","expiry_date","created_at","updated_at","business_id"],
 sales:["id","invoice_no","subtotal","total_amount","amount_tendered","change_amount","created_at","business_id"],
 sale_items:["id","sale_id","product_id","product_name","category","sale_mode","quantity_kg","unit_price","line_total","business_id"],
 audit_logs:["id","timestamp","action_type","product_id","product_name","reference_no","old_value","new_value","delta_display","details","business_id"],
} as const;
export type TableName=keyof typeof BACKUP_TABLES;
export type Row=Record<string,string|number|null>;
export type Backup={format:"unipos-backup",version:1,schemaVersion:2|3|4|6|8|13|15|16|17|18|19|20|21|22|23|24|25|26|27|28|30|32,purchasing?:PurchasingTables,businessFeatures?:BusinessFeatures,warrantyClaims?:Row[],settlements?:Row[],kitchenOrders?:Row[],barcodes?:Row[],serialInventory?:SerialTables,deposits?:DepositTables,refunds?:RefundTables,services?:Row[],madeToOrder?:Row[],modifierConsumptions?:Row[],ingredients?:Row[],preparation?:PreparationTables,batches?:BatchTables,variants?:VariantTables,catalogActivity?:Row[],operationalEngine?:"legacy"|"universal",universal?:UniversalBackupTables,createdAt:string,tables:Record<TableName,Row[]>,images:Record<string,string>,omittedImages?:{kind:"logo"|"product";name:string}[]};
export function validateBackup(value:unknown):Backup{
 if(!value||typeof value!=="object")throw Error("Invalid backup.");
 const b=value as Backup;
 if(b.format!=="unipos-backup"||b.version!==1||![2,3,4,6,8,13,15,16,17,18,19,20,21,22,23,24,25,26,27,28,30,32].includes(b.schemaVersion)||!b.tables||!b.images||typeof b.images!=="object")throw Error("Unsupported backup format.");
 for(const [table,columns] of Object.entries(BACKUP_TABLES)){
  const rows=b.tables[table as TableName];
  if(!Array.isArray(rows))throw Error("Missing table: "+table);
  for(const row of rows){
   if(!row||typeof row!=="object"||Object.keys(row).length!==columns.length)throw Error("Invalid row in "+table);
   for(const key of columns){const v=row[key];if(!Object.prototype.hasOwnProperty.call(row,key)||!(v===null||typeof v==="string"||typeof v==="number"&&Number.isFinite(v)))throw Error("Invalid column: "+table+"."+key);}
  }
 }
 const profiles=b.tables.business_profiles;
 if(profiles.length!==1||b.tables.business_settings.length!==1)throw Error("Expected one business.");
 const p=profiles[0],id=p.id;
 if(typeof id!=="string"||!id||typeof p.name!=="string"||!p.name.trim()||!(p.template_id==="agrivet"||isPieceTemplate(p.template_id))||p.currency!=="PHP")throw Error("Invalid business identity.");
 for(const table of Object.keys(BACKUP_TABLES) as TableName[])if(table!=="business_profiles"&&b.tables[table].some(row=>row.business_id!==id))throw Error("Business ownership mismatch.");
 if(b.schemaVersion===30||b.schemaVersion===32&&b.businessFeatures!==undefined){b.businessFeatures=validateBusinessFeatures(b.businessFeatures);if(b.operationalEngine!=="universal")throw Error("Custom features require a universal business.");}else if(b.businessFeatures!==undefined)throw Error("Custom features require backup schema 30.");
 const effective=resolveBusinessCapabilities(String(p.template_id),b.businessFeatures);
 const settings=b.tables.business_settings[0];
 if(settings.template_version!==1||!["product-grid","compact-list"].includes(String(settings.layout_id))||typeof settings.appearance_json!=="string")throw Error("Invalid business settings.");
 validateAppearance(JSON.parse(settings.appearance_json));
 if(typeof b.createdAt!=="string"||!Number.isFinite(Date.parse(b.createdAt)))throw Error("Invalid backup date.");
 for(const table of ["business_categories","products","sales","sale_items","audit_logs"] as const){const ids=new Set<number>();for(const row of b.tables[table]){if(typeof row.id!=="number"||!Number.isSafeInteger(row.id)||row.id<=0||ids.has(row.id))throw Error("Invalid or duplicate record ID in "+table);ids.add(row.id);}}
 const products=new Set(b.tables.products.map(row=>row.id)),sales=new Set(b.tables.sales.map(row=>row.id));
 for(const item of b.tables.sale_items)if(!products.has(item.product_id)||!sales.has(item.sale_id))throw Error("Broken sale relationship.");
 for(const row of b.tables.products)for(const key of ["price_per_kg","sack_price","stock_qty","low_stock_threshold","sack_kg"])if(typeof row[key]!=="number"||Number(row[key])<0||(key==="sack_kg"&&Number(row[key])===0))throw Error("Invalid product value.");
 for(const row of b.tables.sales)for(const key of ["subtotal","total_amount","amount_tendered","change_amount"])if(typeof row[key]!=="number"||Number(row[key])<0)throw Error("Invalid sale amount.");
 for(const row of b.tables.sale_items){if(!["KILO","SACK","PESO"].includes(String(row.sale_mode)))throw Error("Invalid sale mode.");for(const key of ["quantity_kg","unit_price","line_total"])if(typeof row[key]!=="number"||Number(row[key])<=0)throw Error("Invalid sale line.");}
 for(const row of [...profiles,...b.tables.products]){const uri=row.logo_uri??row.image_uri;if(uri!==null&&uri!==undefined&&(typeof uri!=="string"||!Object.prototype.hasOwnProperty.call(b.images,uri)))throw Error("Missing backup image.");}
 for(const data of Object.values(b.images))if(typeof data!=="string"||!data.length||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))throw Error("Invalid image data.");
 if((b.schemaVersion===6||b.schemaVersion===8||(b.schemaVersion===13||b.schemaVersion===15||b.schemaVersion===16||b.schemaVersion===17||b.schemaVersion===18||(b.schemaVersion===19||b.schemaVersion===20||b.schemaVersion===21||b.schemaVersion===22||(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32))))))))))){if(b.operationalEngine!=="universal")throw Error("Invalid backup engine.");}
 else if(b.operationalEngine!==undefined||p.template_id!=="agrivet")throw Error("Invalid legacy backup engine or template.");
 if(b.schemaVersion===3||b.schemaVersion===4||(b.schemaVersion===6||b.schemaVersion===8||(b.schemaVersion===13||b.schemaVersion===15||b.schemaVersion===16||b.schemaVersion===17||b.schemaVersion===18||(b.schemaVersion===19||b.schemaVersion===20||b.schemaVersion===21||b.schemaVersion===22||(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32))))))))))){
  if(b.schemaVersion===3&&b.universal){
   if(!Array.isArray(b.universal.universal_products)||!Array.isArray(b.universal.universal_sales))throw Error("Invalid universal backup tables.");
   b.universal={...b.universal,universal_products:b.universal.universal_products.map(p=>({...p,subcategory:"",image_uri:null,batch_number:null,expiry_date:null,allow_value_sale:0})),universal_sales:b.universal.universal_sales.map(s=>({...s,request_payload:null}))};
   b.schemaVersion=4;
  }
  if(b.schemaVersion!==8&&(b.schemaVersion!==13&&b.schemaVersion!==15&&b.schemaVersion!==16&&b.schemaVersion!==17&&b.schemaVersion!==18&&b.schemaVersion!==19&&b.schemaVersion!==20&&b.schemaVersion!==21&&b.schemaVersion!==22&&(b.schemaVersion!==23&&(b.schemaVersion!==24&&(b.schemaVersion!==25&&(b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32))))))))&&b.universal&&Array.isArray(b.universal.universal_sale_items))b.universal={...b.universal,universal_sale_items:b.universal.universal_sale_items.map(row=>Object.prototype.hasOwnProperty.call(row,"category_snapshot")?row:{...row,category_snapshot:null})};
  const canonical=validateUniversalTables(b.universal,id);
  const ingredientIds=new Set(((b.schemaVersion===19||b.schemaVersion===20||b.schemaVersion===21||b.schemaVersion===22||(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32))))))))?validateIngredientRows(b.ingredients??[],id,canonical.universal_products,canonical.selling_options,canonical.universal_sale_items):[]).map(row=>row.product_id));
  const serviceIds=new Set(((b.schemaVersion===22||(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32))))))))?validateServiceRows(b.services??[],id,canonical.universal_products,canonical.selling_options,canonical.stock_movements,[...(b.ingredients??[]),...(b.madeToOrder??[]),...(b.batches?.batch_tracking??[]),...(b.preparation?.configurations??[]),...(b.variants?.members??[])]):[]).map(row=>row.product_id));
  if(b.schemaVersion!==17&&b.schemaVersion!==18&&b.schemaVersion!==19&&b.schemaVersion!==20&&b.schemaVersion!==21&&b.schemaVersion!==22&&(b.schemaVersion!==23&&(b.schemaVersion!==24&&(b.schemaVersion!==25&&(b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32)))))))&&canonical.universal_products.some(p=>p.stock_unit==="millimeter"||p.stock_unit==="milliliter"))throw Error("Measured units require backup schema 17.");
  if((b.schemaVersion===13||b.schemaVersion===15||b.schemaVersion===16||b.schemaVersion===17||b.schemaVersion===18||(b.schemaVersion===19||b.schemaVersion===20||b.schemaVersion===21||b.schemaVersion===22||(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32))))))))))validateCatalogActivity(b.catalogActivity,id,canonical.universal_products);
  if((b.schemaVersion===6||b.schemaVersion===8||(b.schemaVersion===13||b.schemaVersion===15||b.schemaVersion===16||b.schemaVersion===17||b.schemaVersion===18||(b.schemaVersion===19||b.schemaVersion===20||b.schemaVersion===21||b.schemaVersion===22||(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32))))))))))&&isPieceTemplate(p.template_id)&&(b.tables.products.length||b.tables.sales.length||b.tables.sale_items.length||b.tables.audit_logs.length))throw Error("Retail backup contains incompatible records.");
  if(b.schemaVersion===6||b.schemaVersion===8||(b.schemaVersion===13||b.schemaVersion===15||b.schemaVersion===16||b.schemaVersion===17||b.schemaVersion===18||(b.schemaVersion===19||b.schemaVersion===20||b.schemaVersion===21||b.schemaVersion===22||(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32)))))))))){
   const optionsByProduct=new Map<number,SellingOption[]>();
   for(const o of canonical.selling_options){const list=optionsByProduct.get(Number(o.product_id))??[];list.push({id:String(o.id),label:String(o.label),stockUnit:o.stock_unit as StockUnit,stockPerOption:Number(o.stock_per_option),priceCentavos:Number(o.price_centavos),quantityScale:Number(o.quantity_scale)});optionsByProduct.set(Number(o.product_id),list);}
   for(const product of canonical.universal_products){
    const options=optionsByProduct.get(Number(product.id))??[];
    assertCatalogCapabilities(effective,{service:serviceIds.has(product.id),ingredientOnly:ingredientIds.has(product.id),stockUnit:product.stock_unit as StockUnit,options,allowValueSale:product.allow_value_sale===1,batchNumber:typeof product.batch_number==="string"?product.batch_number:null,expiryDate:typeof product.expiry_date==="string"?product.expiry_date:null});
   }
  }
  if(b.schemaVersion===15||(b.schemaVersion===16||b.schemaVersion===17||b.schemaVersion===18||(b.schemaVersion===19||b.schemaVersion===20||b.schemaVersion===21||b.schemaVersion===22||(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32)))))))))&&b.variants!==undefined){if(!effective.variants)throw Error("Variants are unavailable for this template.");validateVariantTables(b.variants,id,canonical.universal_products);}
  if(b.schemaVersion===16||(b.schemaVersion===17||b.schemaVersion===18||(b.schemaVersion===19||b.schemaVersion===20||b.schemaVersion===21||b.schemaVersion===22||(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32)))))))))&&b.batches!==undefined){if(!effective.batchExpiry)throw Error("Batch tracking unavailable for template.");validateBatchTables(b.batches,id,canonical.universal_products,canonical.universal_sale_items);}
  if(b.schemaVersion===18||(b.schemaVersion===19||b.schemaVersion===20||b.schemaVersion===21||b.schemaVersion===22||(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32))))))))&&b.preparation!==undefined){const caps=effective,data=validatePreparationTables(b.preparation,id,canonical.universal_products,canonical.stock_movements);if(!caps.recipeInventory&&(data.production.length||data.configurations.some(c=>c.recipe_json!==null)))throw Error("Recipe inventory unavailable.");if(data.configurations.some(c=>ingredientIds.has(c.product_id))||data.production.some(c=>ingredientIds.has(c.product_id)))throw Error("Ingredient-only product cannot be a finished product.");if(!caps.modifiers&&data.configurations.some(c=>c.modifiers_json!=="[]"))throw Error("Modifiers unavailable.");for(const row of data.configurations){const linked=validateModifierGroups(JSON.parse(String(row.modifiers_json)),Number(row.product_id)).flatMap(g=>g.choices.flatMap(c=>c.ingredients??[]));if(linked.length&&(b.schemaVersion!==20&&b.schemaVersion!==21&&b.schemaVersion!==22&&(b.schemaVersion!==23&&(b.schemaVersion!==24&&(b.schemaVersion!==25&&(b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32)))))))||linked.some(i=>!ingredientIds.has(i.productId))))throw Error("Invalid ingredient-linked modifier.");}}
  if(b.schemaVersion===21||(b.schemaVersion===22||(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32))))))))&&b.madeToOrder!==undefined){if(!effective.recipeInventory)throw Error("Made-to-order unavailable for this template.");validateMadeToOrderRows(b.madeToOrder,id,canonical.universal_products,b.ingredients??[],b.preparation?.configurations??[],b.batches?.batch_tracking??[]);}
  if(b.schemaVersion===20||b.schemaVersion===21||b.schemaVersion===22||(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32))))))))validateModifierConsumptions(b.modifierConsumptions??[],id,b.ingredients??[],canonical.universal_sales,canonical.universal_sale_items,canonical.stock_movements,b.schemaVersion===21||b.schemaVersion===22||(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32))))))));
  else validateModifierConsumptions([],id,[],canonical.universal_sales,canonical.universal_sale_items,canonical.stock_movements);
  if(b.schemaVersion===23||(b.schemaVersion===24||(b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32))))))){const refunds=validateRefundTables(b.refunds??{refunds:[],lines:[]},id,canonical.universal_sales,canonical.universal_sale_items,canonical.stock_movements);if(b.schemaVersion===23&&refunds.lines.some(l=>l.returned_units!=null))throw Error("Partial returns require backup schema 24.");}
  validateSerialTables((b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32)))))?b.serialInventory??{configs:[],units:[]}:{configs:[],units:[]},id,canonical.universal_products,canonical.selling_options,canonical.universal_sale_items,canonical.universal_sales,[...(b.ingredients??[]),...(b.services??[]),...(b.madeToOrder??[]),...(b.batches?.batch_tracking??[]),...(b.preparation?.configurations??[])],b.warrantyClaims??[]);
  if((b.schemaVersion===25||(b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32)))))&&b.deposits!==undefined)validateDepositTables(b.deposits,id);
  if((b.schemaVersion===26||(b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32)))))validateBarcodeRows(b.barcodes??[],id,canonical.universal_products,b.ingredients??[]);
  if((b.schemaVersion===27||(b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32))))validateKitchenRows(b.kitchenOrders??[],id,canonical.universal_sales);
  if((b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32)))validateWarrantyClaims(b.warrantyClaims??[],id,b.serialInventory?.units??[],canonical.stock_movements);
  validateSettlementRows((b.schemaVersion===28||(b.schemaVersion===30||b.schemaVersion===32))?b.settlements??[]:[],id,canonical.universal_sales,b.refunds,b.deposits);
  if((b.schemaVersion===30||b.schemaVersion===32)){if(!effective.barcode&&b.barcodes?.length||!effective.serials&&b.serialInventory?.configs.length||!effective.deposits&&b.deposits?.issues.length||!effective.kitchen&&b.kitchenOrders?.length)throw Error("Backup records depend on disabled business features.");}
  for(const p of canonical.universal_products)if(typeof p.image_uri==="string"&&!Object.prototype.hasOwnProperty.call(b.images,p.image_uri))throw Error("Missing universal backup image.");
 }
 else if(b.universal!==undefined)throw Error("Legacy backup cannot contain universal tables.");
 if((b.schemaVersion!==13&&b.schemaVersion!==15&&b.schemaVersion!==16&&b.schemaVersion!==17&&b.schemaVersion!==18&&b.schemaVersion!==19&&b.schemaVersion!==20&&b.schemaVersion!==21&&b.schemaVersion!==22&&(b.schemaVersion!==23&&(b.schemaVersion!==24&&(b.schemaVersion!==25&&(b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32))))))))&&b.catalogActivity!==undefined)throw Error("Catalog activity requires backup schema 13.");
 if(b.schemaVersion!==15&&b.schemaVersion!==16&&b.schemaVersion!==17&&b.schemaVersion!==18&&b.schemaVersion!==19&&b.schemaVersion!==20&&b.schemaVersion!==21&&b.schemaVersion!==22&&(b.schemaVersion!==23&&(b.schemaVersion!==24&&(b.schemaVersion!==25&&(b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32)))))))&&b.variants!==undefined)throw Error("Variant records require backup schema 15.");
 if(b.schemaVersion!==16&&b.schemaVersion!==17&&b.schemaVersion!==18&&b.schemaVersion!==19&&b.schemaVersion!==20&&b.schemaVersion!==21&&b.schemaVersion!==22&&(b.schemaVersion!==23&&(b.schemaVersion!==24&&(b.schemaVersion!==25&&(b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32)))))))&&b.batches!==undefined)throw Error("Batch records require backup schema 16.");
 if(b.schemaVersion!==18&&b.schemaVersion!==19&&b.schemaVersion!==20&&b.schemaVersion!==21&&b.schemaVersion!==22&&(b.schemaVersion!==23&&(b.schemaVersion!==24&&(b.schemaVersion!==25&&(b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32)))))))&&b.preparation!==undefined)throw Error("Preparation records require backup schema 18.");
 if(b.schemaVersion!==19&&b.schemaVersion!==20&&b.schemaVersion!==21&&b.schemaVersion!==22&&(b.schemaVersion!==23&&(b.schemaVersion!==24&&(b.schemaVersion!==25&&(b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32)))))))&&b.ingredients!==undefined)throw Error("Ingredient-only records require backup schema 19.");
 if(b.schemaVersion!==20&&b.schemaVersion!==21&&b.schemaVersion!==22&&(b.schemaVersion!==23&&(b.schemaVersion!==24&&(b.schemaVersion!==25&&(b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32)))))))&&b.modifierConsumptions!==undefined)throw Error("Modifier consumption requires backup schema 20.");
 if(b.schemaVersion!==21&&b.schemaVersion!==22&&(b.schemaVersion!==23&&(b.schemaVersion!==24&&(b.schemaVersion!==25&&(b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32)))))))&&b.madeToOrder!==undefined)throw Error("Made-to-order requires backup schema 21.");
 if(b.schemaVersion!==22&&(b.schemaVersion!==23&&(b.schemaVersion!==24&&(b.schemaVersion!==25&&(b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32)))))))&&b.services!==undefined)throw Error("Service records require backup schema 22.");
 if((b.schemaVersion!==23&&(b.schemaVersion!==24&&(b.schemaVersion!==25&&(b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32)))))))&&b.refunds!==undefined)throw Error("Refund records require backup schema 23.");
 if((b.schemaVersion!==25&&(b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32)))))&&(b.serialInventory!==undefined||b.deposits!==undefined))throw Error("Serial and deposit records require backup schema 25.");
 if((b.schemaVersion!==26&&(b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32))))&&b.barcodes!==undefined)throw Error("Barcodes require backup schema 26.");
 if((b.schemaVersion!==27&&(b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32)))&&b.kitchenOrders!==undefined)throw Error('Kitchen orders require backup schema 27.');
 if((b.schemaVersion!==28&&(b.schemaVersion!==30&&b.schemaVersion!==32))&&(b.settlements!==undefined||b.warrantyClaims!==undefined))throw Error("Checkout settlements require backup schema 28.");
 if(b.schemaVersion===32){if(b.operationalEngine!=="universal"||!b.universal)throw Error("Purchasing requires universal backup data.");validatePurchasingTables(b.purchasing,id,b.universal.stock_movements);}
 else if(b.purchasing!==undefined)throw Error("Purchasing records require backup schema 32.");
 return b;
}
