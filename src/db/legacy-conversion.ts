import {exactScaled} from "./legacy-precision";
import type {Row} from "./backup-format";
import {emptyUniversalTables,type UniversalBackupTables,validateUniversalTables} from "./universal-backup";
/** Read-only catalog conversion preview. Legacy sales stay intact; opening movements are cutover balances. */
export function previewLegacyCatalog(businessId:string,products:readonly Row[],timestamp:string):UniversalBackupTables{
 const tables=emptyUniversalTables();
 for(const p of products){
  if(p.business_id!==businessId)throw Error("Legacy product ownership mismatch.");
  const id=Number(p.id),stock=exactScaled(Number(p.stock_qty),1000);
  tables.universal_products.push({business_id:businessId,id,sku:p.sku,name:p.name,category:p.category,stock_unit:"gram",stock_units:stock,low_stock_units:exactScaled(Number(p.low_stock_threshold),1000),archived:0,subcategory:p.subcategory??"",image_uri:p.image_uri??null,batch_number:p.batch_number??null,expiry_date:p.expiry_date??null,allow_value_sale:p.allow_peso_sale===1?1:0});
  const kilo=exactScaled(Number(p.price_per_kg),100),sack=exactScaled(Number(p.sack_price),100),size=exactScaled(Number(p.sack_kg),1000);
  if(kilo>0)tables.selling_options.push({business_id:businessId,product_id:id,id:"kilo",label:"Kilo",stock_unit:"gram",stock_per_option:1000,price_centavos:kilo,quantity_scale:1000});
  if(sack>0)tables.selling_options.push({business_id:businessId,product_id:id,id:"sack",label:"Sack",stock_unit:"gram",stock_per_option:size,price_centavos:sack,quantity_scale:1000});
  if(stock>0)tables.stock_movements.push({id:tables.stock_movements.length+1,business_id:businessId,product_id:id,stock_unit:"gram",kind:"opening",delta:stock,balance_after:stock,reference:"legacy-cutover-preview",created_at:timestamp});
 }
 return validateUniversalTables(tables,businessId);
}
