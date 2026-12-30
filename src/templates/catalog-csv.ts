import {parseLegacyDecimal,parseRequiredNumericInput} from "../utils/input-validation";
import { parseCsv } from "../utils/csv";
import { validateAgriVetProduct, type NewProduct } from "./agrivet-product";

export const CATALOG_HEADERS = ["sku","name","category","subcategory","price_per_kg","sack_kg","sack_price","stock_qty","low_stock_threshold","allow_peso_sale","batch_number","expiry_date"] as const;
export const CATALOG_CSV_TEMPLATE = CATALOG_HEADERS.join(",") + "\r\n";
export const MAX_CATALOG_ROWS = 5000;
export function parseCatalogCsv(text: string,canonicalPrecision=false): NewProduct[] {
  if (text.length > 5_000_000) throw Error("CSV is too large (maximum 5 MB).");
  const rows = parseCsv(text);
  if (rows.length < 2) throw Error("CSV contains no products.");
  if (rows.length > MAX_CATALOG_ROWS + 1) throw Error("Maximum 5000 products per import.");
  const headers = rows[0].map(h=>h.trim().toLowerCase());
  if (new Set(headers).size !== headers.length) throw Error("Duplicate CSV headers.");
  for (const required of ["sku","name","category","price_per_kg","sack_kg","sack_price"]) {
    if (!headers.includes(required)) throw Error("Missing CSV column: " + required);
  }
  const skus = new Set<string>(), names = new Set<string>();
  return rows.slice(1).map((row,index)=>{
    try {
      if(row.length !== headers.length) throw Error("Column count does not match header.");
      const cell = (key:string)=>row[headers.indexOf(key)]?.trim() ?? "";
      const number = (key:string, fallback?:number)=>{
        const v=cell(key);
        if(!v){if(fallback!==undefined)return fallback;throw Error(key+" is required.");}
        try{if(canonicalPrecision){const scale=key==="price_per_kg"||key==="sack_price"?100:1000;const units=parseRequiredNumericInput(v,{scale,allowZero:true});const decimal=units/scale;if(!Number.isFinite(decimal)||Math.round(decimal*scale)!==units)throw Error("Value cannot be represented exactly.");return decimal;}return parseLegacyDecimal(v,true);}catch(e){throw Error(key+" must be a supported non-negative decimal number: "+(e instanceof Error?e.message:String(e)));}
      };
      const flag=cell("allow_peso_sale").toLowerCase();
      if(flag&&!["1","0","yes","no","true","false"].includes(flag))throw Error("Invalid peso selling flag.");
      const p:NewProduct={sku:cell("sku"),name:cell("name"),category:cell("category"),subcategory:cell("subcategory"),price_per_kg:number("price_per_kg"),sack_kg:number("sack_kg"),sack_price:number("sack_price"),stock_qty:number("stock_qty",0),low_stock_threshold:number("low_stock_threshold",25),allow_peso_sale:!flag||["1","yes","true"].includes(flag)?1:0,image_uri:null,batch_number:cell("batch_number")||null,expiry_date:cell("expiry_date")||null};
      validateAgriVetProduct(p);
      const sku=p.sku.toLowerCase(), name=p.name.toLowerCase();
      if(skus.has(sku)||names.has(name))throw Error("Duplicate SKU or product name in file.");
      skus.add(sku);names.add(name);return p;
    }catch(e){throw Error("CSV data row "+(index+1)+": "+(e instanceof Error?e.message:String(e)));}
  });
}
