import {isService} from "./service-products";
import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
import {validateIngredients,type Recipe} from "../domain/preparation";
import {isIngredientOnly} from "./ingredient-inventory";
export async function createMadeToOrderSchema(db:MigrationDatabase){
 await db.execAsync("CREATE TABLE IF NOT EXISTS made_to_order_products(business_id TEXT NOT NULL,product_id INTEGER NOT NULL,PRIMARY KEY(business_id,product_id),FOREIGN KEY(business_id,product_id) REFERENCES universal_products(business_id,id))");
}
export async function isMadeToOrder(db:CheckoutDatabase,b:string,p:number){return !!await db.getFirstAsync("SELECT product_id FROM made_to_order_products WHERE business_id=? AND product_id=?",[b,p]);}
export async function setMadeToOrder(db:CheckoutDatabase,b:string,p:number,enabled:boolean,recipe:Recipe|null){
 if(!enabled){await db.runAsync("DELETE FROM made_to_order_products WHERE business_id=? AND product_id=?",[b,p]);return;}
 const product=await db.getFirstAsync<{stock_unit:string;stock_units:number;archived:number}>("SELECT stock_unit,stock_units,archived FROM universal_products WHERE business_id=? AND id=?",[b,p]);
 if(!product||product.archived||product.stock_unit!=="piece"||product.stock_units!==0||await isIngredientOnly(db,b,p)||await isService(db,b,p)||await db.getFirstAsync("SELECT product_id FROM batch_tracking WHERE business_id=? AND product_id=?",[b,p]))throw Error("Made-to-order requires an active piece product with zero finished stock and no batch tracking.");
 if(!recipe)throw Error("Made-to-order requires a recipe.");
 for(const i of validateIngredients(recipe.ingredients,p))if(!await isIngredientOnly(db,b,i.productId)||!await db.getFirstAsync("SELECT id FROM universal_products WHERE business_id=? AND id=? AND archived=0",[b,i.productId]))throw Error("Made-to-order recipes require active ingredient-only stock.");
 await db.runAsync("INSERT OR IGNORE INTO made_to_order_products(business_id,product_id) VALUES(?,?)",[b,p]);
}
export async function readMadeToOrderRows(db:CheckoutDatabase,b:string){return db.getAllAsync<Row>("SELECT business_id,product_id FROM made_to_order_products WHERE business_id=? ORDER BY product_id",[b]);}
export async function insertMadeToOrderRows(db:CheckoutDatabase,rows:readonly Row[]){for(const row of rows)await db.runAsync("INSERT INTO made_to_order_products(business_id,product_id) VALUES(?,?)",[row.business_id,row.product_id]);}
export async function deleteMadeToOrderRows(db:CheckoutDatabase,b:string){await db.runAsync("DELETE FROM made_to_order_products WHERE business_id=?",[b]);}
export function validateMadeToOrderRows(input:unknown,b:string,products:readonly Row[],ingredientRows:readonly Row[],configurations:readonly Row[],tracked:readonly Row[]):Row[]{
 if(!Array.isArray(input))throw Error("Missing made-to-order records.");
 const ingredientIds=new Set(ingredientRows.map(p=>p.product_id)),trackedIds=new Set(tracked.map(p=>p.product_id)),seen=new Set<number>(),byId=new Map(products.map(p=>[p.id,p])),recipes=new Map(configurations.map(p=>[p.product_id,p.recipe_json]));
 for(const row of input){
  if(!row||typeof row!=="object"||Object.keys(row).length!==2||row.business_id!==b||!Number.isSafeInteger(row.product_id)||row.product_id<=0||seen.has(row.product_id))throw Error("Invalid made-to-order identity.");
  const p=byId.get(row.product_id),recipe=recipes.get(row.product_id);
  if(!p||p.stock_unit!=="piece"||p.stock_units!==0||ingredientIds.has(row.product_id)||trackedIds.has(row.product_id)||typeof recipe!=="string")throw Error("Invalid made-to-order product.");
  if(validateIngredients(JSON.parse(recipe)?.ingredients,row.product_id).some(i=>!ingredientIds.has(i.productId)))throw Error("Invalid made-to-order recipe ingredient.");
  seen.add(row.product_id);
 }
 return input as Row[];
}
