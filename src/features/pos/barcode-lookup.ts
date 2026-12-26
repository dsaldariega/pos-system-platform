export type BarcodeMatch<T>={status:"empty"|"not-found"|"ambiguous"}|{status:"matched";product:T};
export type ProductSelectionResult="added"|"options"|"rejected";
/** Codes are strings: never parse as numbers or discard leading zeroes.
 * Scan all active products, irrespective of current catalog filters. */
export function findBarcodeProduct<T extends {sku:string;barcodes?:readonly string[]}>(products:readonly T[],raw:string):BarcodeMatch<T>{
 const code=raw.trim().toLowerCase();
 if(!code)return {status:"empty"};
 let match:T|undefined;
 for(const product of products){
  if(product.sku.trim().toLowerCase()!==code&&!product.barcodes?.some(v=>v.trim().toLowerCase()===code))continue;
  if(match!==undefined)return {status:"ambiguous"};
  match=product;
 }
 return match===undefined?{status:"not-found"}:{status:"matched",product:match};
}
