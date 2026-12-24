import {quoteOperationalOption} from "../../domain/agrivet-selling";
import type {OperationalProduct} from "../../db/operational-catalog";
import {sumCentavos,type SaleQuote} from "../../domain/selling";
import type {CheckoutLine} from "../../db/universal-checkout";
export type CanonicalCartLine={product:OperationalProduct;optionLabel:string;mode:"quantity"|"value";quote:SaleQuote};
export function canonicalTotal(cart:readonly CanonicalCartLine[]){return sumCentavos(cart.map(l=>l.quote.lineTotalCentavos));}
export function remainingCanonicalStock(cart:readonly CanonicalCartLine[],p:OperationalProduct){return p.stockQuantity-cart.filter(l=>l.product.id===p.id).reduce((a,l)=>a+l.quote.stockUnits,0);}
export function appendCanonicalLine(cart:readonly CanonicalCartLine[],product:OperationalProduct,optionId:string,input:number,mode:"quantity"|"value"="quantity"):CanonicalCartLine[]{
 const option=product.options.find(o=>o.id===optionId);
 if(!option||option.stockUnit!==product.stockUnit)throw Error("Selling option unavailable.");
 if(mode==="value"&&(!product.allowValueSale||optionId!=="kilo"))throw Error("Value selling unavailable.");
 const quote=quoteOperationalOption(option,input,mode,product.stockUnit==="gram");
 if(quote.stockUnits>remainingCanonicalStock(cart,product))throw Error("Insufficient stock.");
 // Keep individual quotes instead of merging and changing rounded totals.
 const next=[...cart,{product,optionLabel:option.label,mode,quote}];canonicalTotal(next);return next;
}
export function checkoutLines(cart:readonly CanonicalCartLine[]):CheckoutLine[]{
 return cart.map(l=>({productId:l.product.id,optionId:l.quote.optionId,inputUnits:l.quote.inputUnits,expectedPriceCentavos:l.quote.priceCentavos,expectedStockPerOption:l.product.options.find(o=>o.id===l.quote.optionId)?.stockPerOption,expectedQuantityScale:l.product.options.find(o=>o.id===l.quote.optionId)?.quantityScale,mode:l.mode}));
}

/** Only a single, unambiguous whole-piece option can bypass the selection dialog. */
export function directSellingOption(product:OperationalProduct){
 const o=product.options[0];
 return product.stockUnit==="piece"&&!product.allowValueSale&&product.options.length===1&&o?.stockUnit==="piece"&&o.stockPerOption===1&&o.quantityScale===1?o:undefined;
}
function sameOption(a:CanonicalCartLine,product:OperationalProduct,optionId:string){
 const old=a.product.options.find(o=>o.id===optionId),next=product.options.find(o=>o.id===optionId);
 return a.product.id===product.id&&a.quote.optionId===optionId&&a.mode==="quantity"&&old&&next&&old.priceCentavos===next.priceCentavos&&old.stockPerOption===next.stockPerOption&&old.quantityScale===next.quantityScale&&old.label===next.label&&old.stockUnit==="piece"&&next.stockUnit==="piece";
}
/** Whole-piece options can merge exactly. Never merge rounded weight or value quotes. */
export function addCanonicalPieces(cart:readonly CanonicalCartLine[],product:OperationalProduct,optionId:string,quantity:number):CanonicalCartLine[]{
 const option=product.options.find(o=>o.id===optionId);
 if(!option||option.stockUnit!=="piece"||option.quantityScale!==1)throw Error("Whole-piece option required.");
 if(!Number.isSafeInteger(quantity)||quantity<=0)throw Error("Enter a positive whole quantity.");
 const index=cart.findIndex(l=>sameOption(l,product,optionId));
 if(index<0)return appendCanonicalLine(cart,product,optionId,quantity);
 return setCanonicalPieceQuantity(cart,index,cart[index].quote.inputUnits+quantity,product);
}
export function setCanonicalPieceQuantity(cart:readonly CanonicalCartLine[],index:number,quantity:number,product:OperationalProduct):CanonicalCartLine[]{
 const line=cart[index];
 if(!line||!sameOption(line,product,line.quote.optionId))throw Error("Selling option changed. Remove and add the product again.");
 if(!Number.isSafeInteger(quantity)||quantity<0)throw Error("Enter a whole quantity.");
 const rest=cart.filter((_,i)=>i!==index);
 if(quantity===0)return rest;
 const updated=appendCanonicalLine(rest,product,line.quote.optionId,quantity);
 const next=[...cart];next[index]=updated[updated.length-1];return next;
}
