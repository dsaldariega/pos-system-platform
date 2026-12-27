import type {CatalogDraft} from "../db/canonical-inventory";
import {buildRetailOptions} from "./retail-options";
import {variantKey} from "../db/variant-family";
export type VariantAxis={name:string;values:readonly string[]};
export type VariantCombination={key:string;label:string;attributes:Readonly<Record<string,string>>};
/** Stable Cartesian combinations for a future variant editor. Limit the expansion before materializing. */
export function buildVariantCombinations(axes:readonly VariantAxis[],limit=100):VariantCombination[]{
 if(!axes.length||axes.length>3||!Number.isSafeInteger(limit)||limit<1||limit>500)throw Error("Invalid variant axes or limit.");
 const normalized=axes.map(axis=>({name:axis.name.trim(),values:axis.values.map(v=>v.trim())}));
 const names=new Set<string>();let count=1;
 for(const axis of normalized){
  const key=axis.name.toLowerCase();
  if(!key||names.has(key)||!axis.values.length||axis.values.some(v=>!v)||new Set(axis.values.map(v=>v.toLowerCase())).size!==axis.values.length)throw Error("Duplicate or empty variant attributes.");
  names.add(key);count*=axis.values.length;if(count>limit)throw Error("Too many variant combinations.");
 }
 let rows:Record<string,string>[]=[{}];
 for(const axis of normalized)rows=rows.flatMap(row=>axis.values.map(value=>({...row,[axis.name]:value})));
 return rows.map(attributes=>({key:variantKey(attributes),label:Object.values(attributes).join(" / "),attributes}));
}
export type VariantSkuInput={sku:string;priceCentavos:number;openingStock:number;lowStock:number};
export function buildVariantSkuDrafts(parent:{name:string;category:string;subcategory?:string;imageUri?:string|null},combinations:readonly VariantCombination[],inputs:Readonly<Record<string,VariantSkuInput>>):CatalogDraft[]{
 if(!combinations.length||combinations.length>500||new Set(combinations.map(v=>v.key)).size!==combinations.length)throw Error("Invalid variant combinations.");
 const skus=new Set<string>();
 return combinations.map(v=>{
  const input=inputs[v.key];if(!input)throw Error("Every variant requires its own SKU, price and stock.");
  const sku=input.sku.trim(),key=sku.toLowerCase();if(skus.has(key))throw Error("Duplicate variant SKU.");skus.add(key);
  const draft:CatalogDraft={sku,name:parent.name.trim()+" — "+v.label,category:parent.category,subcategory:parent.subcategory??"",imageUri:parent.imageUri??null,stockUnit:"piece",openingStock:input.openingStock,lowStock:input.lowStock,allowValueSale:false,options:buildRetailOptions(input.priceCentavos,[])};
  if(!sku||!parent.name.trim()||!parent.category.trim()||parent.category.trim().toLowerCase()==="all"||![input.openingStock,input.lowStock].every(v=>Number.isSafeInteger(v)&&v>=0))throw Error("Invalid variant catalog draft.");
  return draft;
 });
}
