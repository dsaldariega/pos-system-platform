import {quotePreparedModifiers,recipeConfiguration,planProduction,mergeIngredientRequirements,type RecipeIngredient,type ModifierSelection} from "../../domain/preparation";
import {sellableStock} from "../../db/operational-catalog";
import {quoteOperationalOption} from "../../domain/agrivet-selling";
import type {OperationalProduct} from "../../db/operational-catalog";
import {sumCentavos,type SaleQuote} from "../../domain/selling";
import type {CheckoutLine} from "../../db/universal-checkout";
export type CanonicalCartLine={product:OperationalProduct;optionLabel:string;mode:"quantity"|"value";quote:SaleQuote;modifierSelections?:readonly ModifierSelection[];modifierConfiguration?:string;modifierExtraCentavos?:number;modifierLabel?:string;recipeConfiguration?:string;ingredientRequirements?:readonly RecipeIngredient[];serials?:readonly string[]};
export function canonicalTotal(cart:readonly CanonicalCartLine[]){return sumCentavos(cart.map(l=>l.quote.lineTotalCentavos));}
function reservedIngredients(cart:readonly CanonicalCartLine[]){const totals=new Map<number,number>();for(const line of cart)for(const i of line.ingredientRequirements??[]){const n=(totals.get(i.productId)??0)+i.quantity;if(!Number.isSafeInteger(n))throw Error("Ingredient quantity overflow.");totals.set(i.productId,n);}return totals;}
/** Build cart reservations once per render, not once per visible tile. */
export function createCartAvailability(cart:readonly CanonicalCartLine[],today?:string){
 const ingredients=reservedIngredients(cart),sold=new Map<number,number>();
 for(const line of cart)sold.set(line.product.id,(sold.get(line.product.id)??0)+line.quote.stockUnits);
 return (p:OperationalProduct)=>{
  if(p.madeToOrder)return p.recipe?.ingredients.length?Math.max(0,Math.min(...p.recipe.ingredients.map(i=>Math.floor(((p.ingredientAvailability?.[i.productId]??0)-(ingredients.get(i.productId)??0))/i.quantity)))):0;
  return sellableStock(p,today)-(sold.get(p.id)??0);
 };
}
export function remainingCanonicalStock(cart:readonly CanonicalCartLine[],p:OperationalProduct){
 if(p.madeToOrder){const reserved=reservedIngredients(cart);return p.recipe?.ingredients.length?Math.max(0,Math.min(...p.recipe.ingredients.map(i=>Math.floor(((p.ingredientAvailability?.[i.productId]??0)-(reserved.get(i.productId)??0))/i.quantity)))):0;}
 return sellableStock(p)-cart.filter(l=>l.product.id===p.id).reduce((a,l)=>a+l.quote.stockUnits,0);
}
export function appendCanonicalLine(cart:readonly CanonicalCartLine[],product:OperationalProduct,optionId:string,input:number,mode:"quantity"|"value"="quantity",selections:readonly ModifierSelection[]=[],serials:readonly string[]=[]):CanonicalCartLine[]{
 if(product.ingredientOnly)throw Error("Ingredient-only product cannot be sold.");
 const option=product.options.find(o=>o.id===optionId);
 if(!option||option.stockUnit!==product.stockUnit)throw Error("Selling option unavailable.");
 if(mode==="value"&&(!product.allowValueSale||optionId!=="kilo"))throw Error("Value selling unavailable.");
 const quote=quoteOperationalOption(option,input,mode,product.stockUnit==="gram");
 if(product.serialTracking){const used=new Set(cart.filter(l=>l.product.id===product.id).flatMap(l=>l.serials??[]));if(serials.length!==quote.stockUnits||new Set(serials).size!==serials.length||serials.some(s=>used.has(s)||!product.serialTracking!.available.includes(s)))throw Error("Select available serial numbers.");}else if(serials.length)throw Error("Serial tracking unavailable.");
 const groups=product.modifiers??[];
 if(groups.length&&(mode!=="quantity"||option.stockUnit!=="piece"||option.stockPerOption!==1))throw Error("Modifiers require individual pieces.");
 const mod=quotePreparedModifiers(groups,selections,product.id,input);
 let recipeSnapshot:string|undefined,base:RecipeIngredient[]=[];
 if(product.madeToOrder){if(!product.recipe||mode!=="quantity"||option.stockUnit!=="piece"||option.stockPerOption!==1||option.quantityScale!==1)throw Error("Made-to-order recipe unavailable.");recipeSnapshot=recipeConfiguration(product.recipe,product.id);base=planProduction(product.id,product.recipe,input).ingredients;}
 const ingredientRequirements=mergeIngredientRequirements(base,mod.ingredients),reserved=reservedIngredients(cart);
 if(ingredientRequirements.some(i=>i.quantity+(reserved.get(i.productId)??0)>(product.ingredientAvailability?.[i.productId]??0)))throw Error("Insufficient eligible ingredients for this order.");
 quote.lineTotalCentavos=sumCentavos([quote.lineTotalCentavos,mod.extraCentavos]);
 if(quote.stockUnits>remainingCanonicalStock(cart,product))throw Error("Insufficient stock.");
 // Keep individual quotes instead of merging and changing rounded totals.
 const next=[...cart,{product,optionLabel:option.label,mode,quote,serials:product.serialTracking?[...serials]:undefined,recipeConfiguration:recipeSnapshot,ingredientRequirements,...(groups.length?{modifierSelections:selections.map(s=>({groupId:s.groupId,choiceIds:[...s.choiceIds]})),modifierConfiguration:mod.configuration,modifierExtraCentavos:mod.extraCentavos,modifierLabel:mod.label}:{})}];canonicalTotal(next);return next;
}
export function checkoutLines(cart:readonly CanonicalCartLine[]):CheckoutLine[]{
 return cart.map(l=>({productId:l.product.id,optionId:l.quote.optionId,inputUnits:l.quote.inputUnits,expectedPriceCentavos:l.quote.priceCentavos,expectedStockPerOption:l.product.options.find(o=>o.id===l.quote.optionId)?.stockPerOption,expectedQuantityScale:l.product.options.find(o=>o.id===l.quote.optionId)?.quantityScale,mode:l.mode,...(l.product.serialTracking?{serials:l.serials,expectedWarrantyDays:l.product.serialTracking.warrantyDays}:{}),...(l.recipeConfiguration===undefined?{}:{expectedRecipeConfiguration:l.recipeConfiguration}),...(l.modifierConfiguration!==undefined?{modifierSelections:l.modifierSelections,expectedModifierConfiguration:l.modifierConfiguration,expectedModifierExtraCentavos:l.modifierExtraCentavos}:{})}));
}

/** Only a single, unambiguous whole-piece option can bypass the selection dialog. */
export function directSellingOption(product:OperationalProduct){
 const o=product.options[0];
 return !product.serialTracking&&!product.ingredientOnly&&!product.madeToOrder&&!product.modifiers?.length&&product.stockUnit==="piece"&&!product.allowValueSale&&product.options.length===1&&o?.stockUnit==="piece"&&o.stockPerOption===1&&o.quantityScale===1?o:undefined;
}
function sameOption(a:CanonicalCartLine,product:OperationalProduct,optionId:string){
 const old=a.product.options.find(o=>o.id===optionId),next=product.options.find(o=>o.id===optionId);
 return !product.serialTracking&&!a.product.serialTracking&&!a.recipeConfiguration&&!product.madeToOrder&&!a.modifierConfiguration&&!product.modifiers?.length&&a.product.id===product.id&&a.quote.optionId===optionId&&a.mode==="quantity"&&old&&next&&old.priceCentavos===next.priceCentavos&&old.stockPerOption===next.stockPerOption&&old.quantityScale===next.quantityScale&&old.label===next.label&&old.stockUnit==="piece"&&next.stockUnit==="piece";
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

/** AgriVet step sizes match the legacy cashier controls. Each quote remains independent. */
export function canonicalLineStep(line:CanonicalCartLine):number{
 if(line.mode==="value")return 1000;
 if(line.quote.stockUnit==="piece")return 1;
 const option=line.product.options.find(o=>o.id===line.quote.optionId);
 return line.quote.optionId==="sack"?(option?.quantityScale??1000):250;
}
export function setCanonicalLineInput(cart:readonly CanonicalCartLine[],index:number,input:number,product:OperationalProduct):CanonicalCartLine[]{
 const line=cart[index];if(!line||line.product.id!==product.id)throw Error("Order line unavailable.");
 const old=line.product.options.find(o=>o.id===line.quote.optionId),next=product.options.find(o=>o.id===line.quote.optionId);
 if(!old||!next||old.priceCentavos!==next.priceCentavos||old.stockPerOption!==next.stockPerOption||old.quantityScale!==next.quantityScale||old.stockUnit!==next.stockUnit||old.label!==next.label)throw Error("Selling option changed. Remove and add the product again.");
 if(!Number.isSafeInteger(input)||input<0)throw Error("Invalid selling quantity.");
 const rest=cart.filter((_,i)=>i!==index);if(input===0)return rest;
 if(line.product.serialTracking||product.serialTracking)throw Error("Remove and select serial numbers again to change quantity.");
 if(line.recipeConfiguration!==(product.madeToOrder&&product.recipe?recipeConfiguration(product.recipe,product.id):undefined))throw Error("Preparation method or recipe changed. Remove and add the product again.");
 if(line.modifierConfiguration!==undefined&&JSON.stringify(product.modifiers??[])!==line.modifierConfiguration)throw Error("Modifiers changed. Remove and add this product again.");
 const updated=appendCanonicalLine(rest,product,line.quote.optionId,input,line.mode,line.modifierSelections);
 const result=[...cart];result[index]=updated[updated.length-1];return result;
}
export function stepCanonicalLine(cart:readonly CanonicalCartLine[],index:number,direction:-1|1,product:OperationalProduct){
 const line=cart[index];if(!line)throw Error("Order line unavailable.");
 return setCanonicalLineInput(cart,index,Math.max(0,line.quote.inputUnits+direction*canonicalLineStep(line)),product);
}
export function canIncreaseCanonicalLine(cart:readonly CanonicalCartLine[],index:number):boolean{
 const line=cart[index];if(!line)return false;
 try{stepCanonicalLine(cart,index,1,line.product);return true;}catch{return false;}
}
