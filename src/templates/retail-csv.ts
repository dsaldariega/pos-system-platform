import {parseRequiredNumericInput} from "../utils/input-validation";
import {parseCsv} from "../utils/csv";
import {parseRetailPrice,validateRetailProduct,RETAIL_CSV_HEADERS,RETAIL_CSV_METADATA_HEADERS,type RetailProductInput} from "./retail-product";
export const RETAIL_CSV_TEMPLATE=RETAIL_CSV_HEADERS.join(",")+"\r\n";
export const RETAIL_CSV_METADATA_TEMPLATE=RETAIL_CSV_METADATA_HEADERS.join(",")+"\r\n";
export function parseRetailCatalog(text:string):RetailProductInput[]{
 if(text.length>5_000_000)throw Error("CSV exceeds size limit.");
 const [header,...rows]=parseCsv(text);
 if(!header||!rows.length||rows.length>5000)throw Error("CSV must contain 1 to 5000 products.");
 const keys=header.map(s=>s.trim().toLowerCase());
 if(new Set(keys).size!==keys.length)throw Error("Duplicate CSV headers.");
 for(const key of ["sku","name","category","unit_price"])if(!keys.includes(key))throw Error("Missing CSV column: "+key);
 const skus=new Set<string>(),names=new Set<string>();
 const integer=(value:string,fallback:number)=>value?parseRequiredNumericInput(value,{scale:1,allowZero:true}):fallback;
 return rows.map((row,i)=>{
  try{
   if(row.length!==header.length)throw Error("Column count mismatch.");
   const get=(key:string)=>row[keys.indexOf(key)]?.trim()??"";
   const p:RetailProductInput={sku:get("sku"),name:get("name"),category:get("category"),subcategory:get("subcategory"),unitPriceCentavos:parseRetailPrice(get("unit_price")),stockPieces:integer(get("stock_pieces"),0),lowStockPieces:integer(get("low_stock_pieces"),5),imageUri:null,...(keys.includes("batch_number")?{batchNumber:get("batch_number")||null}:{}),...(keys.includes("expiry_date")?{expiryDate:get("expiry_date")||null}:{})};
   validateRetailProduct(p);if(p.unitPriceCentavos<=0)throw Error("Price must be positive.");
   const sku=p.sku.toLowerCase(),name=p.name.toLowerCase();
   if(skus.has(sku)||names.has(name))throw Error("Duplicate SKU or name.");
   skus.add(sku);names.add(name);return p;
  }catch(e){throw Error("CSV data row "+(i+1)+": "+(e instanceof Error?e.message:String(e)));}
 });
}

/** Update imports require explicit stock and all editable CSV fields; no implicit zeroing. */
export function parseRetailUpdate(text:string):RetailProductInput[]{
 if(text.length>5_000_000)throw Error("CSV exceeds size limit.");
 const rows=parseCsv(text),header=rows[0]?.map(s=>s.trim().toLowerCase())??[];
 for(const field of RETAIL_CSV_HEADERS)if(!header.includes(field))throw Error("Update requires column: "+field);
 for(const row of rows.slice(1))for(const field of ["stock_pieces","low_stock_pieces"])if(!row[header.indexOf(field)]?.trim())throw Error("Update requires an explicit "+field+" value.");
 return parseRetailCatalog(text);
}
