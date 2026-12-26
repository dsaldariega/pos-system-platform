import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
import {allocateStockLots} from "../domain/batch-allocation";
import {quotePreparedModifiers,validateIngredients,planProduction,recipeConfiguration,mergeIngredientRequirements,type RecipeIngredient} from "../domain/preparation";
import {applyStockMovement} from "../domain/stock-movement";
import type {StockUnit} from "../domain/selling";
import {isBatchTracked,assertLotBalance,deductLot} from "./batch-inventory";
import {isIngredientOnly} from "./ingredient-inventory";
export async function createModifierConsumptionSchema(db:MigrationDatabase){
 await db.execAsync(`CREATE TABLE IF NOT EXISTS modifier_consumptions(
 business_id TEXT NOT NULL,sale_id INTEGER NOT NULL,line_no INTEGER NOT NULL,ingredients_json TEXT NOT NULL,reference TEXT NOT NULL,
 PRIMARY KEY(business_id,sale_id,line_no),UNIQUE(business_id,reference),
 FOREIGN KEY(business_id,sale_id,line_no) REFERENCES universal_sale_items(business_id,sale_id,line_no));`);
}
export async function consumeModifierIngredients(db:CheckoutDatabase,b:string,saleId:number,lineNo:number,ingredients:readonly RecipeIngredient[],today:string,madeToOrder=false){
 if(!ingredients.length)return;
 const reference=(madeToOrder?"PREP-":"ADDON-")+saleId+"-"+lineNo;
 if(await db.getFirstAsync("SELECT id FROM stock_movements WHERE business_id=? AND reference=?",[b,reference]))throw Error("Add-on stock reference already exists.");
 for(const i of ingredients){
  const p=await db.getFirstAsync<{stock_unit:StockUnit;stock_units:number;archived:number;expiry_date:string|null}>("SELECT stock_unit,stock_units,archived,expiry_date FROM universal_products WHERE business_id=? AND id=?",[b,i.productId]);
  if(!p||p.archived||!await isIngredientOnly(db,b,i.productId))throw Error("Add-on ingredient unavailable.");
  const next=applyStockMovement(p.stock_units,{businessId:b,productId:i.productId,unit:p.stock_unit,kind:"adjustment",delta:-i.quantity,reference});
  if(await isBatchTracked(db,b,i.productId)){
   const lots=await assertLotBalance(db,b,i.productId,p.stock_units);
   for(const a of allocateStockLots(lots.map(l=>({id:String(l.id),quantity:l.quantity,expiryDate:l.expiry_date,receivedAt:l.received_at})),i.quantity,today))await deductLot(db,b,i.productId,Number(a.lotId),a.quantity,"deduction",reference);
   await assertLotBalance(db,b,i.productId,next);
  }else if(p.expiry_date&&p.expiry_date<today)throw Error("Add-on ingredient has expired.");
  await db.runAsync("UPDATE universal_products SET stock_units=? WHERE business_id=? AND id=?",[next,b,i.productId]);
  await db.runAsync("INSERT INTO stock_movements(business_id,product_id,stock_unit,kind,delta,balance_after,reference) VALUES(?,?,?,?,?,?,?)",[b,i.productId,p.stock_unit,"adjustment",-i.quantity,next,reference]);
 }
 await db.runAsync("INSERT INTO modifier_consumptions(business_id,sale_id,line_no,ingredients_json,reference) VALUES(?,?,?,?,?)",[b,saleId,lineNo,JSON.stringify(ingredients),reference]);
}
export async function readModifierConsumptions(db:CheckoutDatabase,b:string){return db.getAllAsync<Row>("SELECT business_id,sale_id,line_no,ingredients_json,reference FROM modifier_consumptions WHERE business_id=? ORDER BY sale_id,line_no",[b]);}
export async function insertModifierConsumptions(db:CheckoutDatabase,rows:readonly Row[]){for(const row of rows)await db.runAsync("INSERT INTO modifier_consumptions(business_id,sale_id,line_no,ingredients_json,reference) VALUES(?,?,?,?,?)",[row.business_id,row.sale_id,row.line_no,row.ingredients_json,row.reference]);}
export async function deleteModifierConsumptions(db:CheckoutDatabase,b:string){await db.runAsync("DELETE FROM modifier_consumptions WHERE business_id=?",[b]);}
export function validateModifierConsumptions(input:unknown,b:string,ingredients:readonly Row[],sales:readonly Row[],lines:readonly Row[],movements:readonly Row[],allowMadeToOrder=false):Row[]{
 if(!Array.isArray(input))throw Error("Missing modifier consumption records.");
 const allowed=new Set(ingredients.map(i=>i.product_id)),key=(s:unknown,l:unknown)=>JSON.stringify([s,l]),lineMap=new Map(lines.map(l=>[key(l.sale_id,l.line_no),l])),expected=new Map<string,{ingredients:RecipeIngredient[];madeToOrder:boolean}>(),seen=new Set<string>();
 for(const sale of sales){
  if(typeof sale.request_payload!=="string")continue;
  let payload:any;try{payload=JSON.parse(sale.request_payload);}catch{continue;}
  if(!Array.isArray(payload?.[1]))continue;
  for(const [i,line] of payload[1].entries()){
   if(!Array.isArray(line))continue;
   const mod=line.find((v:unknown)=>!!v&&typeof v==="object"&&!Array.isArray(v)&&Object.prototype.hasOwnProperty.call(v,"configuration"));
   const recipe=line.find((v:unknown)=>!!v&&typeof v==="object"&&!Array.isArray(v)&&Object.prototype.hasOwnProperty.call(v,"recipe"));
   let base:RecipeIngredient[]=[];
   if(recipe){if(!allowMadeToOrder||typeof recipe.recipe!=="string"||line[4]!=="quantity")throw Error("Invalid historical recipe quote.");const parsed=JSON.parse(recipe.recipe);if(recipeConfiguration(parsed,line[0])!==recipe.recipe)throw Error("Invalid recipe snapshot.");base=planProduction(line[0],parsed,line[2]).ingredients;}
   const result=mod&&typeof mod.configuration==="string"?quotePreparedModifiers(JSON.parse(mod.configuration),mod.modifiers??[],line[0],line[2]):null;
   if(result&&result.extraCentavos!==mod.extra)throw Error("Invalid historical modifier quote.");
   const combined=mergeIngredientRequirements(base,result?.ingredients??[]);if(!combined.length)continue;
   const sold=lineMap.get(key(sale.id,i+1));if(!sold||sold.product_id!==line[0]||(recipe&&(sold.stock_unit!=="piece"||sold.stock_units!==line[2])))throw Error("Invalid historical preparation quote.");
   expected.set(key(sale.id,i+1),{ingredients:combined,madeToOrder:!!recipe});
  }
 }
 const byReference=new Map<string,Row[]>();for(const m of movements){const k=String(m.reference),rows=byReference.get(k)??[];rows.push(m);byReference.set(k,rows);}
 for(const row of input){
  const k=key(row?.sale_id,row?.line_no),line=lineMap.get(k),plan=expected.get(k);
  if(!row||typeof row!=="object"||Object.keys(row).length!==5||row.business_id!==b||!line||!plan||seen.has(k)||row.reference!==(plan.madeToOrder?"PREP-":"ADDON-")+row.sale_id+"-"+row.line_no||typeof row.ingredients_json!=="string")throw Error("Invalid modifier consumption record.");
  const items=validateIngredients(JSON.parse(row.ingredients_json),Number(line.product_id)),entries=byReference.get(row.reference)??[];
  if(JSON.stringify(items)!==JSON.stringify(plan.ingredients)||items.some(i=>!allowed.has(i.productId))||entries.length!==items.length||items.some(i=>entries.filter(m=>m.kind==="adjustment"&&m.product_id===i.productId&&m.delta===-i.quantity).length!==1))throw Error("Modifier ingredient consumption reconciliation failed.");
  seen.add(k);
 }
 if(seen.size!==expected.size)throw Error("Missing historical modifier consumption.");
 return input as Row[];
}
