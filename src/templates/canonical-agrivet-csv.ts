import {parseCsv} from "../utils/csv";
import {CATALOG_HEADERS,parseCatalogCsv} from "./catalog-csv";
import {validateAgriVetProduct,type NewProduct} from "./agrivet-product";
import {buildAgriVetOptions} from "./agrivet-options";
import {exactScaled} from "../db/legacy-precision";
import type {CatalogDraft} from "../db/canonical-inventory";
import type {OperationalProduct} from "../db/operational-catalog";
export function agrivetCsvDraft(p:NewProduct):CatalogDraft{
 validateAgriVetProduct(p);
 return {sku:p.sku,name:p.name,category:p.category,subcategory:p.subcategory,imageUri:null,stockUnit:"gram",openingStock:exactScaled(p.stock_qty,1000),lowStock:exactScaled(p.low_stock_threshold,1000),allowValueSale:p.allow_peso_sale===1,batchNumber:p.batch_number,expiryDate:p.expiry_date,options:buildAgriVetOptions(exactScaled(p.price_per_kg,100),exactScaled(p.sack_kg,1000),exactScaled(p.sack_price,100),p.allow_peso_sale===1)};
}
export function parseCanonicalAgriVetCsv(raw:string,mode:"add"|"update"){
 if(raw.length>5000000)throw Error("CSV is too large.");
 if(mode==="update"){
 const [header,...rows]=parseCsv(raw),keys=header?.map(v=>v.trim().toLowerCase())??[];
 for(const field of CATALOG_HEADERS)if(!keys.includes(field))throw Error("Update requires column: "+field);
 for(const row of rows)for(const field of ["stock_qty","low_stock_threshold","allow_peso_sale"])if(!row[keys.indexOf(field)]?.trim())throw Error("Update requires explicit "+field+".");
 }
 return parseCatalogCsv(raw,true).map(agrivetCsvDraft);
}
export function agrivetInventoryRows(items:readonly OperationalProduct[]){
 return [CATALOG_HEADERS,...items.map(p=>{
 if(p.stockUnit!=="gram")throw Error("Unexpected inventory unit.");
 const kilo=p.options.find(o=>o.id==="kilo"),sack=p.options.find(o=>o.id==="sack");
 return [p.sku,p.name,p.category,p.subcategory,((kilo?.priceCentavos??0)/100).toFixed(2),String((sack?.stockPerOption??50000)/1000),((sack?.priceCentavos??0)/100).toFixed(2),String(p.stockQuantity/1000),String(p.lowStockQuantity/1000),p.allowValueSale?"1":"0",p.batchNumber??"",p.expiryDate??""];
 })];
}
