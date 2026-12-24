import type {CartLine} from "../../types";
import {calculateSale} from "../../utils/sales";
/** Reconcile every original quote instead of comparing individually rounded additions
 * against a freshly calculated aggregate. Never change the recorded amount or weight.
 * Old pending carts without inputs retain their original validation behavior. */
export function assertLegacyLineQuote(l:CartLine){
 if(!Number.isFinite(l.quantityKg)||l.quantityKg<=0||!Number.isFinite(l.unitPrice)||l.unitPrice<=0||!Number.isFinite(l.lineTotal)||l.lineTotal<=0||!["KILO","SACK","PESO"].includes(l.saleMode))throw Error("Invalid sale line for "+l.product.name);
 const cents=Math.round(l.lineTotal*100);
 if(!Number.isSafeInteger(cents)||Math.abs(l.lineTotal-cents/100)>1e-8)throw Error("Invalid sale amount for "+l.product.name);
 if(l.quoteInputs!==undefined){
  if(!Array.isArray(l.quoteInputs)||!l.quoteInputs.length)throw Error("Missing original quotes.");
  if(l.saleMode==="PESO"&&!l.product.allow_peso_sale)throw Error("Peso sales are disabled.");
  let weight=0,total=0;
  for(const input of l.quoteInputs){
   const quote=calculateSale(input,l.saleMode,l.product.price_per_kg,l.product.sack_kg,l.product.sack_price);
   if(quote.unitPrice!==l.unitPrice)throw Error("Selling price changed.");
   weight+=quote.quantityKg;total+=Math.round(quote.lineTotal*100);
   if(!Number.isSafeInteger(total)||!Number.isFinite(weight))throw Error("Sale outside supported range.");
  }
  if(total!==cents||Math.abs(weight-l.quantityKg)>1e-8)throw Error("Original quotes do not match sale line for "+l.product.name);
  return;
 }
 const expected=l.saleMode==="SACK"?l.quantityKg/l.product.sack_kg*l.unitPrice:l.quantityKg*l.unitPrice;
 const tolerance=l.saleMode==="PESO"?Math.max(0.02,l.product.price_per_kg*0.0005+0.01):0.02;
 if(!Number.isFinite(expected)||Math.abs(expected-l.lineTotal)>tolerance)throw Error("Invalid "+l.saleMode.toLowerCase()+" sale total for "+l.product.name);
}
