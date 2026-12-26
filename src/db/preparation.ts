import {serialConfig} from "./serial-inventory";
import {isService} from "./service-products";
import {isMadeToOrder} from "./made-to-order";
import {isIngredientOnly} from "./ingredient-inventory";
import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
import {validateIngredients,validateModifierGroups,type Recipe,type ModifierGroup} from "../domain/preparation";
export const PREPARATION_COLUMNS=["business_id","product_id","recipe_json","modifiers_json"] as const;
export const PRODUCTION_COLUMNS=["business_id","id","product_id","quantity","ingredients_json","reference","created_at"] as const;
export type PreparationTables={configurations:Row[];production:Row[]};
const positive=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>0;
export async function createPreparationSchema(db:MigrationDatabase){
 await db.execAsync(`CREATE TABLE IF NOT EXISTS product_preparation(
 business_id TEXT NOT NULL,product_id INTEGER NOT NULL,recipe_json TEXT,modifiers_json TEXT NOT NULL DEFAULT '[]',
 PRIMARY KEY(business_id,product_id),FOREIGN KEY(business_id,product_id) REFERENCES universal_products(business_id,id));
 CREATE TABLE IF NOT EXISTS production_runs(
 business_id TEXT NOT NULL,id INTEGER NOT NULL CHECK(id>0),product_id INTEGER NOT NULL,
 quantity INTEGER NOT NULL CHECK(typeof(quantity)='integer' AND quantity>0),
 ingredients_json TEXT NOT NULL,reference TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(business_id,id),UNIQUE(business_id,reference),FOREIGN KEY(business_id,product_id) REFERENCES universal_products(business_id,id));
 `);
}
export function parseRecipe(raw:string|null,productId:number):Recipe|null{
 if(raw===null)return null;
 const value=JSON.parse(raw);return {ingredients:validateIngredients(value?.ingredients,productId)};
}
export async function readPreparation(db:CheckoutDatabase,b:string,p:number):Promise<{recipe:Recipe|null;modifiers:ModifierGroup[];madeToOrder:boolean}>{
 const row=await db.getFirstAsync<{recipe_json:string|null;modifiers_json:string}>("SELECT recipe_json,modifiers_json FROM product_preparation WHERE business_id=? AND product_id=?",[b,p]);
 const madeToOrder=await isMadeToOrder(db,b,p);
 return row?{recipe:parseRecipe(row.recipe_json,p),modifiers:validateModifierGroups(JSON.parse(row.modifiers_json),p),madeToOrder}:{recipe:null,modifiers:[],madeToOrder};
}
export async function savePreparation(db:CheckoutDatabase,b:string,p:number,recipe:Recipe|null,groups:readonly ModifierGroup[]){
 const output=await db.getFirstAsync<{stock_unit:string;archived:number}>("SELECT stock_unit,archived FROM universal_products WHERE business_id=? AND id=?",[b,p]);
 if(!output||output.archived||output.stock_unit!=="piece"||await isIngredientOnly(db,b,p)||await isService(db,b,p)||await serialConfig(db,b,p))throw Error("Preparation requires an active piece-based finished product.");
 const normalized=recipe?{ingredients:validateIngredients(recipe.ingredients,p)}:null,modifiers=validateModifierGroups(groups,p);
 for(const i of modifiers.flatMap(g=>g.choices.flatMap(c=>c.ingredients??[])))if(!await isIngredientOnly(db,b,i.productId))throw Error("Add-ons must reference ingredient-only products.");
 const ids=new Set([...(normalized?.ingredients??[]),...modifiers.flatMap(g=>g.choices.flatMap(c=>c.ingredients??[]))].map(i=>i.productId));
 for(const id of ids)if(await serialConfig(db,b,id)||!await db.getFirstAsync("SELECT id FROM universal_products WHERE business_id=? AND id=? AND archived=0",[b,id]))throw Error("Ingredient unavailable.");
 await db.runAsync("INSERT INTO product_preparation(business_id,product_id,recipe_json,modifiers_json) VALUES(?,?,?,?) ON CONFLICT(business_id,product_id) DO UPDATE SET recipe_json=excluded.recipe_json,modifiers_json=excluded.modifiers_json",[b,p,normalized?JSON.stringify(normalized):null,JSON.stringify(modifiers)]);
}
export async function readPreparationTables(db:CheckoutDatabase,b:string):Promise<PreparationTables>{
 return {configurations:await db.getAllAsync<Row>("SELECT "+PREPARATION_COLUMNS.join(",")+" FROM product_preparation WHERE business_id=?",[b]),production:await db.getAllAsync<Row>("SELECT "+PRODUCTION_COLUMNS.join(",")+" FROM production_runs WHERE business_id=?",[b])};
}
export function validatePreparationTables(input:unknown,b:string,products:readonly Row[],movements:readonly Row[]):PreparationTables{
 if(!input||typeof input!=="object")throw Error("Missing preparation records.");
 const t=input as PreparationTables;
 if(!Array.isArray(t.configurations)||!Array.isArray(t.production))throw Error("Invalid preparation records.");
 const map=new Map(products.map(p=>[p.id,p])),configs=new Set<number>(),runs=new Set<number>(),references=new Set<string>();
 const exact=(row:Row,cols:readonly string[])=>!!row&&typeof row==="object"&&Object.keys(row).length===cols.length&&cols.every(k=>Object.prototype.hasOwnProperty.call(row,k))&&row.business_id===b;
 const check=(items:readonly {productId:number}[])=>{for(const i of items)if(!map.has(i.productId))throw Error("Missing ingredient product.");};
 for(const row of t.configurations){
  if(!exact(row,PREPARATION_COLUMNS)||!positive(row.product_id)||configs.has(row.product_id)||map.get(row.product_id)?.stock_unit!=="piece"||!(row.recipe_json===null||typeof row.recipe_json==="string")||typeof row.modifiers_json!=="string")throw Error("Invalid preparation configuration.");
  configs.add(row.product_id);check(parseRecipe(row.recipe_json,row.product_id)?.ingredients??[]);
  const groups=validateModifierGroups(JSON.parse(row.modifiers_json),row.product_id);
  check(groups.flatMap(g=>g.choices.flatMap(c=>c.ingredients??[])));
 }
 const byReference=new Map<string,Row[]>();for(const m of movements){const key=String(m.reference),list=byReference.get(key)??[];list.push(m);byReference.set(key,list);}
 for(const row of t.production){
  if(!exact(row,PRODUCTION_COLUMNS)||!positive(row.id)||runs.has(row.id)||!positive(row.product_id)||map.get(row.product_id)?.stock_unit!=="piece"||!positive(row.quantity)||typeof row.ingredients_json!=="string"||typeof row.reference!=="string"||row.reference!=="PROD-"+row.id||references.has(row.reference)||typeof row.created_at!=="string"||!row.created_at.trim())throw Error("Invalid production run.");
  const ingredients=validateIngredients(JSON.parse(row.ingredients_json),row.product_id);check(ingredients);
  const entries=byReference.get(row.reference)??[];
  if(entries.length!==ingredients.length+1||entries.filter(m=>m.product_id===row.product_id&&m.kind==="restock"&&m.delta===row.quantity).length!==1||ingredients.some(i=>entries.filter(m=>m.product_id===i.productId&&m.kind==="adjustment"&&m.delta===-i.quantity).length!==1))throw Error("Production movement reconciliation failed.");
  runs.add(row.id);references.add(row.reference);
 }
 return t;
}
export async function insertPreparationTables(db:CheckoutDatabase,t:PreparationTables){
 for(const [table,cols,rows] of [["product_preparation",PREPARATION_COLUMNS,t.configurations],["production_runs",PRODUCTION_COLUMNS,t.production]] as const)
  for(const row of rows)await db.runAsync("INSERT INTO "+table+"("+cols.join(",")+") VALUES("+cols.map(()=>"?").join(",")+")",cols.map(k=>row[k]));
}
export async function deletePreparationTables(db:CheckoutDatabase,b:string){
 await db.runAsync("DELETE FROM production_runs WHERE business_id=?",[b]);await db.runAsync("DELETE FROM product_preparation WHERE business_id=?",[b]);
}
