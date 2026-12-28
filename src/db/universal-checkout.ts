import {stockCost,combinedCost,snapshotSaleCost} from "./profit-core";
import {snapshotSettlement,settlementTender,type CheckoutSettlement} from "./checkout-settlement";
import {recordRefund} from "./sale-refunds";
import {issueDeposit} from "./container-deposits";
import {createKitchenOrder} from "./kitchen-orders";
import {checkSerialSelection,assignSerials} from "./serial-inventory";
import {isService} from "./service-products";
import {assertServiceOption} from "../templates/catalog-capabilities";
import {consumeModifierIngredients} from "./modifier-consumption";
import {planProduction,recipeConfiguration,mergeIngredientRequirements,type RecipeIngredient} from "../domain/preparation";
import {isIngredientOnly} from "./ingredient-inventory";
import {quotePreparedModifiers,type ModifierSelection} from "../domain/preparation";
import {readPreparation} from "./preparation";
import {readBusinessCapabilities} from "./business-features";
import {allocateTrackedSale} from "./batch-inventory";
import {localDateKey} from "../features/pos/report-period";
import {assertCheckoutCapability} from "../templates/catalog-capabilities";
import {quoteOperationalOption} from "../domain/agrivet-selling";
import {sumCentavos,changeCentavos,type StockUnit,type SellingOption} from "../domain/selling";
import {applyStockMovement} from "../domain/stock-movement";
import {createWriteQueue} from "./write-queue";
import type {MigrationDatabase} from "./migrations";
type SqlValue=string|number|null;
export interface CheckoutDatabase extends MigrationDatabase {
 // Expo SQLite accepts no bind arguments or an explicit bind array, not undefined.
 getAllAsync<T>(sql:string):Promise<T[]>;
 getAllAsync<T>(sql:string,params:SqlValue[]):Promise<T[]>;
 getFirstAsync<T>(sql:string):Promise<T|null>;
 getFirstAsync<T>(sql:string,params:SqlValue[]):Promise<T|null>;
}
export type CheckoutLine={productId:number;optionId:string;inputUnits:number;expectedPriceCentavos:number;expectedStockPerOption?:number;expectedQuantityScale?:number;modifierSelections?:readonly ModifierSelection[];expectedModifierConfiguration?:string;expectedModifierExtraCentavos?:number;expectedRecipeConfiguration?:string;serials?:readonly string[];expectedWarrantyDays?:number;mode:"quantity"|"value"};
export type CheckoutRequest={businessId:string;requestId:string;tenderCentavos:number;settlement?:CheckoutSettlement;lines:readonly CheckoutLine[]};
type SaleRow={id:number;invoice_no:string;total_centavos:number;tender_centavos:number;change_centavos:number;request_payload:string|null};
type ProductRow={name:string;category:string;stock_unit:StockUnit;stock_units:number;archived:number;allow_value_sale:number};
type OptionRow={id:string;label:string;stock_unit:StockUnit;stock_per_option:number;price_centavos:number;quantity_scale:number};
export type CheckoutReceipt={id:number;invoice:string;totalCentavos:number;changeCentavos:number;replayed:boolean};
const receipt=(s:SaleRow,replayed:boolean):CheckoutReceipt=>({id:s.id,invoice:s.invoice_no,totalCentavos:s.total_centavos,changeCentavos:s.change_centavos,replayed});
/** Staged canonical writer. Caller must provide an exclusively owned connection.
 * This factory is not wired to the operational application until cutover and backup are ready.
 */
export function createUniversalCheckout(db:CheckoutDatabase,enqueue=createWriteQueue(),requireActive=false){
 return (request:CheckoutRequest)=>{
  // Snapshot before queueing; callers cannot mutate a pending request.
  const r={...request,settlement:snapshotSettlement(request.settlement),lines:request.lines.map(l=>({...l,...(l.serials!==undefined?{serials:[...l.serials]}:{}),...(l.modifierSelections!==undefined?{modifierSelections:l.modifierSelections.map(s=>({groupId:s.groupId,choiceIds:[...s.choiceIds]}))}:{})}))};
  return enqueue(async()=>{
   if(!r.businessId.trim()||!r.requestId.trim()||!r.lines.length||r.lines.length>1000)throw Error("Invalid checkout request.");
   if(!Number.isSafeInteger(r.tenderCentavos)||r.tenderCentavos<0||(!r.settlement&&r.tenderCentavos===0))throw Error("Invalid tender.");
   for(const l of r.lines)if(!Number.isSafeInteger(l.productId)||l.productId<=0||!l.optionId.trim()||!Number.isSafeInteger(l.inputUnits)||l.inputUnits<=0||!Number.isSafeInteger(l.expectedPriceCentavos)||l.expectedPriceCentavos<=0||!["quantity","value"].includes(l.mode))throw Error("Invalid checkout line.");
   await db.execAsync("BEGIN IMMEDIATE");
   try{
    const profile=await db.getFirstAsync<{id:string;template_id:string}>("SELECT id,template_id FROM business_profiles WHERE id=?",[r.businessId]);
    if(!profile)throw Error("Business not found.");
    if(requireActive&&!(await db.getFirstAsync("SELECT id FROM business_profiles WHERE id=? AND operational_engine='universal'",[r.businessId])))throw Error("Universal checkout is not active.");
    const payload=JSON.stringify([r.tenderCentavos,r.lines.map(l=>[l.productId,l.optionId,l.inputUnits,l.expectedPriceCentavos,l.mode,...(l.expectedStockPerOption===undefined&&l.expectedQuantityScale===undefined?[]:[l.expectedStockPerOption,l.expectedQuantityScale]),...(l.expectedModifierConfiguration===undefined&&l.modifierSelections===undefined&&l.expectedModifierExtraCentavos===undefined?[]:[{modifiers:l.modifierSelections,configuration:l.expectedModifierConfiguration,extra:l.expectedModifierExtraCentavos}]),...(l.expectedRecipeConfiguration===undefined?[]:[{recipe:l.expectedRecipeConfiguration}]),...(l.serials===undefined&&l.expectedWarrantyDays===undefined?[]:[{serials:l.serials,warrantyDays:l.expectedWarrantyDays}])]),...(r.settlement?[r.settlement]:[])]);
    const existing=await db.getFirstAsync<SaleRow>("SELECT id,invoice_no,total_centavos,tender_centavos,change_centavos,request_payload FROM universal_sales WHERE business_id=? AND request_id=?",[r.businessId,r.requestId]);
    // Existing request IDs are lookup-only. Never deduct stock twice. Caller must retain IDs across retries.
    if(existing){if(existing.request_payload!==payload)throw Error("Request ID already used with a different or unverifiable order.");await db.execAsync("COMMIT");return receipt(existing,true);}
    const caps=await readBusinessCapabilities(db,r.businessId);
    if(r.settlement?.kind==="deposit"&&!caps.deposits)throw Error("Deposits are disabled.");
    let refundId:number|null=null,depositId:number|null=null;
    if(r.settlement?.kind==="exchange"){const refund=await recordRefund(db,r.businessId,{...r.settlement.refund,requestId:"exchange:"+r.requestId},true);if(refund.totalCentavos!==r.settlement.expectedRefundCentavos)throw Error("Refund credit changed. Rebuild exchange.");refundId=refund.id;}
    const pending:{line:CheckoutLine;product:ProductRow;option:SellingOption;stockUnits:number;lineTotalCentavos:number;balanceAfter:number;modifierLabel:string;effectivePrice:number;ingredients:RecipeIngredient[];madeToOrder:boolean;service:boolean}[]=[];
    const balances=new Map<number,number>();
    for(const line of r.lines){
     const product=await db.getFirstAsync<ProductRow>("SELECT name,category,stock_unit,stock_units,archived,allow_value_sale FROM universal_products WHERE business_id=? AND id=?",[r.businessId,line.productId]);
     if(!product||product.archived||await isIngredientOnly(db,r.businessId,line.productId))throw Error("Product unavailable for direct sale.");
     const row=await db.getFirstAsync<OptionRow>("SELECT id,label,stock_unit,stock_per_option,price_centavos,quantity_scale FROM selling_options WHERE business_id=? AND product_id=? AND id=?",[r.businessId,line.productId,line.optionId]);
     if(!row||row.stock_unit!==product.stock_unit||row.price_centavos!==line.expectedPriceCentavos||(line.expectedStockPerOption!==undefined&&row.stock_per_option!==line.expectedStockPerOption)||(line.expectedQuantityScale!==undefined&&row.quantity_scale!==line.expectedQuantityScale))throw Error("Selling option or price changed.");
     const option:SellingOption={id:row.id,label:row.label,stockUnit:row.stock_unit,stockPerOption:row.stock_per_option,priceCentavos:row.price_centavos,quantityScale:row.quantity_scale};
     const service=await isService(db,r.businessId,line.productId);
     if(service){if(!caps.services||line.mode!=="quantity"||product.stock_units!==0)throw Error("Service unavailable.");assertServiceOption(option);}else assertCheckoutCapability(caps,option,line.mode);
     if(line.mode==="value"&&(!product.allow_value_sale||option.id!=="kilo"))throw Error("Value selling is disabled for this product.");
     const quote=quoteOperationalOption(option,line.inputUnits,line.mode,option.stockUnit==="gram");
     const preparation=await readPreparation(db,r.businessId,line.productId),groups=preparation.modifiers,madeToOrder=preparation.madeToOrder;
     let recipeIngredients:RecipeIngredient[]=[];
     if(madeToOrder){
      if(!caps.recipeInventory||!preparation.recipe||product.stock_unit!=="piece"||product.stock_units!==0||line.mode!=="quantity"||option.stockPerOption!==1||option.quantityScale!==1)throw Error("Made-to-order configuration unavailable.");
      if(line.expectedRecipeConfiguration!==recipeConfiguration(preparation.recipe,line.productId))throw Error("Recipe changed. Rebuild the order.");
      recipeIngredients=planProduction(line.productId,preparation.recipe,line.inputUnits).ingredients;
     }else if(line.expectedRecipeConfiguration!==undefined)throw Error("Preparation method changed. Rebuild the order.");
     if(groups.length&&(!caps.modifiers||line.mode!=="quantity"||option.stockUnit!=="piece"||option.stockPerOption!==1))throw Error("Modifiers unavailable for this option.");
     const mod=quotePreparedModifiers(groups,line.modifierSelections??[],line.productId,line.inputUnits);
     const hasModifiers=groups.length>0||line.expectedModifierConfiguration!==undefined||line.modifierSelections!==undefined||line.expectedModifierExtraCentavos!==undefined;
     if(hasModifiers&&(line.expectedModifierConfiguration!==mod.configuration||line.expectedModifierExtraCentavos!==mod.extraCentavos))throw Error("Modifier configuration or price changed. Rebuild the order.");
     const effectivePrice=sumCentavos([option.priceCentavos,mod.extraCentavos/line.inputUnits]);
     quote.lineTotalCentavos=sumCentavos([quote.lineTotalCentavos,mod.extraCentavos]);
     await checkSerialSelection(db,r.businessId,line.productId,quote.stockUnits,line.serials??[],line.expectedWarrantyDays);
     const balanceAfter=madeToOrder||service?0:applyStockMovement(balances.get(line.productId)??product.stock_units,{businessId:r.businessId,productId:line.productId,unit:product.stock_unit,kind:"sale",delta:-quote.stockUnits,reference:r.requestId});
     balances.set(line.productId,balanceAfter);
     pending.push({line,product,option,stockUnits:quote.stockUnits,lineTotalCentavos:quote.lineTotalCentavos,balanceAfter,modifierLabel:mod.label,effectivePrice,ingredients:mergeIngredientRequirements(recipeIngredients,mod.ingredients),madeToOrder,service});
    }
    const total=sumCentavos(pending.map(l=>l.lineTotalCentavos)),settled=settlementTender(total,r.tenderCentavos,r.settlement),change=changeCentavos(total,settled.tender);
    const next=await db.getFirstAsync<{id:number}>("SELECT COALESCE(MAX(id),0)+1 id FROM universal_sales WHERE business_id=?",[r.businessId]);
    const id=next?.id??1;if(!Number.isSafeInteger(id)||id<=0)throw Error("Invoice sequence exhausted.");
    const invoice="UP-"+String(id).padStart(8,"0");
    await db.runAsync("INSERT INTO universal_sales(business_id,id,request_id,invoice_no,total_centavos,tender_centavos,change_centavos,request_payload) VALUES(?,?,?,?,?,?,?,?)",[r.businessId,id,r.requestId,invoice,total,settled.tender,change,payload]);
    const saleDay=localDateKey(new Date());
    for(const [i,p] of pending.entries()){
     await db.runAsync("INSERT INTO universal_sale_items(business_id,sale_id,line_no,product_id,product_name,option_label,stock_unit,stock_units,price_centavos,line_total_centavos,category_snapshot) VALUES(?,?,?,?,?,?,?,?,?,?,?)",[r.businessId,id,i+1,p.line.productId,p.product.name,(p.service?"Service":p.option.label)+(p.madeToOrder?" · Made to order":"")+(p.modifierLabel?" · "+p.modifierLabel:"")+(p.line.serials?.length?" · Serial: "+p.line.serials.join(", "):""),p.product.stock_unit,p.stockUnits,p.effectivePrice,p.lineTotalCentavos,p.product.category]);
     if(requireActive){
      const components:(number|null)[]=[];
      if(p.service)components.push(null);else if(!p.madeToOrder)components.push(await stockCost(db,r.businessId,p.line.productId,p.stockUnits));
      for(const ingredient of p.ingredients)components.push(await stockCost(db,r.businessId,ingredient.productId,ingredient.quantity));
      await snapshotSaleCost(db,r.businessId,id,i+1,components.length?combinedCost(components):null);
     }
     await assignSerials(db,r.businessId,p.line.productId,p.line.serials??[],p.line.expectedWarrantyDays,id,i+1,saleDay);
     await consumeModifierIngredients(db,r.businessId,id,i+1,p.ingredients,saleDay,p.madeToOrder);
     if(p.madeToOrder||p.service)continue;
     await allocateTrackedSale(db,r.businessId,p.line.productId,p.stockUnits,p.balanceAfter+p.stockUnits,invoice,id,i+1,saleDay);
     await db.runAsync("UPDATE universal_products SET stock_units=? WHERE business_id=? AND id=?",[p.balanceAfter,r.businessId,p.line.productId]);
     await db.runAsync("INSERT INTO stock_movements(business_id,product_id,stock_unit,kind,delta,balance_after,reference) VALUES(?,?,?,?,?,?,?)",[r.businessId,p.line.productId,p.product.stock_unit,"sale",-p.stockUnits,p.balanceAfter,invoice]);
    }
    if(r.settlement?.kind==="deposit"){const deposit=await issueDeposit(db,r.businessId,{requestId:"checkout:"+r.requestId,label:r.settlement.label,quantity:r.settlement.quantity,unitCentavos:r.settlement.unitCentavos},true);depositId=deposit.id;}
    if(r.settlement)await db.runAsync("INSERT INTO checkout_settlements(business_id,sale_id,kind,refund_id,deposit_id,cash_centavos,adjustment_centavos) VALUES(?,?,?,?,?,?,?)",[r.businessId,id,r.settlement.kind,refundId,depositId,r.tenderCentavos,Math.abs(settled.due-total)]);
    if(caps.kitchen&&pending.some(p=>!p.service))await createKitchenOrder(db,r.businessId,id);
    await db.execAsync("COMMIT");
    return {id,invoice,totalCentavos:total,changeCentavos:change,replayed:false};
   }catch(e){try{await db.execAsync("ROLLBACK");}catch{/* preserve original failure */}throw e;}
  });
 };
}
