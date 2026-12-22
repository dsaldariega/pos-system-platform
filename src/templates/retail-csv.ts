import {parseCsv} from "../utils/csv";
import {parseRetailPrice,validateRetailProduct,RETAIL_CSV_HEADERS,type RetailProductInput} from "./retail-product";
export const RETAIL_CSV_TEMPLATE=RETAIL_CSV_HEADERS.join(",")+"\r\n";
export function parseRetailCatalog(text:string):RetailProductInput[]{
 if(text.length>5_000_000)throw Error("CSV exceeds size limit.");
 const [header,...rows]=parseCsv(text);
 if(!header||!rows.length||rows.length>5000)throw Error("CSV must contain 1 to 5000 products.");
 const keys=header.map(s=>s.trim().toLowerCase());
 if(new Set(keys).size!==keys.length)throw Error("Duplicate CSV headers.");
 for(const key of ["sku","name","category","unit_price"])if(!keys.includes(key))throw Error("Missing CSV column: "+key);
 const skus=new Set<string>(),names=new Set<string>();
 const integer=(value:string,fallback:number)=>{if(!value)return fallback;if(!/^\d+$/.test(value))throw Error("Stock quantities must be whole numbers.");return Number(value);};
 return rows.map((row,i)=>{
  try{
   if(row.length!==header.length)throw Error("Column count mismatch.");
   const get=(key:string)=>row[keys.indexOf(key)]?.trim()??"";
   const p:RetailProductInput={sku:get("sku"),name:get("name"),category:get("category"),subcategory:get("subcategory"),unitPriceCentavos:parseRetailPrice(get("unit_price")),stockPieces:integer(get("stock_pieces"),0),lowStockPieces:integer(get("low_stock_pieces"),5),imageUri:null};
   validateRetailProduct(p);
   const sku=p.sku.toLowerCase(),name=p.name.toLowerCase();
   if(skus.has(sku)||names.has(name))throw Error("Duplicate SKU or name.");
   skus.add(sku);names.add(name);return p;
  }catch(e){throw Error("CSV data row "+(i+1)+": "+(e instanceof Error?e.message:String(e)));}
 });
}
