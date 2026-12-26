import {validDateKey} from "../features/pos/report-period";
/** Retail domain uses integer pieces and integer centavos, not weight fields. */
export interface RetailProductInput {
 sku:string;
 name:string;
 category:string;
 subcategory:string;
 unitPriceCentavos:number;
 stockPieces:number;
 lowStockPieces:number;
 imageUri:string|null;
 /** Undefined preserves metadata during an update; null explicitly clears it. */
 batchNumber?:string|null;
 expiryDate?:string|null;
}
export function validateRetailProduct(p:RetailProductInput):void{
 if(p.expiryDate!=null&&!validDateKey(p.expiryDate))throw Error("Expiry must be a valid YYYY-MM-DD date.");
 if(!p.sku.trim()||!p.name.trim()||!p.category.trim()||p.category.trim().toLowerCase()==="all")throw Error("SKU, name and category are required.");
 for(const [label,value] of [["Unit price",p.unitPriceCentavos],["Stock",p.stockPieces],["Low-stock threshold",p.lowStockPieces]] as const){
  if(!Number.isSafeInteger(value)||value<0)throw Error(label+" must be a non-negative whole number.");
 }
}
export function parseRetailPrice(value:string):number{
 const text=value.trim();
 if(!/^\d+(?:\.\d{1,2})?$/.test(text))throw Error("Enter a PHP price with up to two decimal places.");
 const [whole,fraction=""]=text.split(".");
 const cents=Number(whole)*100+Number(fraction.padEnd(2,"0"));
 if(!Number.isSafeInteger(cents))throw Error("Price is outside the supported range.");
 return cents;
}
export const RETAIL_DEFAULT_CATEGORIES=["Grocery","Beverages","Household","Personal Care"] as const;
export const RETAIL_CSV_HEADERS=["sku","name","category","subcategory","unit_price","stock_pieces","low_stock_pieces"] as const;

export const RETAIL_CSV_METADATA_HEADERS=[...RETAIL_CSV_HEADERS,"batch_number","expiry_date"] as const;
