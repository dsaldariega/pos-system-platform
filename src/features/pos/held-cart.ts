import {appendCanonicalLine,checkoutLines,canonicalTotal,type CanonicalCartLine} from "./canonical-cart";
import type {OperationalProduct} from "../../db/operational-catalog";
import type {HeldOrder} from "../../db/held-orders";
/** Rebuild each quote against current stock and configuration. */
export function rebuildHeldCart(order:HeldOrder,products:readonly OperationalProduct[]):CanonicalCartLine[]{
 let cart:CanonicalCartLine[]=[];
 for(const line of order.lines){
  const product=products.find(p=>p.id===line.productId);
  if(!product)throw Error("A held product is no longer available.");
  cart=appendCanonicalLine(cart,product,line.optionId,line.inputUnits,line.mode,line.modifierSelections,line.serials);
  const current=checkoutLines(cart)[cart.length-1];
  if(JSON.stringify(current)!==JSON.stringify(line))throw Error(product.name+": price or configuration changed. Recreate the order.");
 }
 if(!cart.length||canonicalTotal(cart)!==order.totalCentavos)throw Error("Held order total changed.");
 return cart;
}
