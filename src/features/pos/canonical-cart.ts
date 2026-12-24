import type {OperationalProduct} from "../../db/operational-catalog";
import {quoteSellingOption,quoteStockByValue,sumCentavos,type SaleQuote} from "../../domain/selling";
import type {CheckoutLine} from "../../db/universal-checkout";
export type CanonicalCartLine={product:OperationalProduct;optionLabel:string;mode:"quantity"|"value";quote:SaleQuote};
export function canonicalTotal(cart:readonly CanonicalCartLine[]){return sumCentavos(cart.map(l=>l.quote.lineTotalCentavos));}
export function remainingCanonicalStock(cart:readonly CanonicalCartLine[],p:OperationalProduct){return p.stockQuantity-cart.filter(l=>l.product.id===p.id).reduce((a,l)=>a+l.quote.stockUnits,0);}
export function appendCanonicalLine(cart:readonly CanonicalCartLine[],product:OperationalProduct,optionId:string,input:number,mode:"quantity"|"value"="quantity"):CanonicalCartLine[]{
 const option=product.options.find(o=>o.id===optionId);
 if(!option||option.stockUnit!==product.stockUnit)throw Error("Selling option unavailable.");
 if(mode==="value"&&(!product.allowValueSale||optionId!=="kilo"))throw Error("Value selling unavailable.");
 const quote=mode==="value"?quoteStockByValue(option,input):quoteSellingOption(option,input);
 if(quote.stockUnits>remainingCanonicalStock(cart,product))throw Error("Insufficient stock.");
 // Keep individual quotes instead of merging and changing rounded totals.
 const next=[...cart,{product,optionLabel:option.label,mode,quote}];canonicalTotal(next);return next;
}
export function checkoutLines(cart:readonly CanonicalCartLine[]):CheckoutLine[]{
 return cart.map(l=>({productId:l.product.id,optionId:l.quote.optionId,inputUnits:l.quote.inputUnits,expectedPriceCentavos:l.quote.priceCentavos,expectedStockPerOption:l.product.options.find(o=>o.id===l.quote.optionId)?.stockPerOption,expectedQuantityScale:l.product.options.find(o=>o.id===l.quote.optionId)?.quantityScale,mode:l.mode}));
}
