import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
export async function createIngredientSchema(db:MigrationDatabase){
 await db.execAsync(`CREATE TABLE IF NOT EXISTS ingredient_products(
 business_id TEXT NOT NULL,product_id INTEGER NOT NULL,
 PRIMARY KEY(business_id,product_id),FOREIGN KEY(business_id,product_id) REFERENCES universal_products(business_id,id));`);
}
export async function isIngredientOnly(db:CheckoutDatabase,b:string,id:number){
 return !!await db.getFirstAsync("SELECT product_id FROM ingredient_products WHERE business_id=? AND product_id=?",[b,id]);
}
export async function readIngredientRows(db:CheckoutDatabase,b:string){
 return db.getAllAsync<Row>("SELECT business_id,product_id FROM ingredient_products WHERE business_id=? ORDER BY product_id",[b]);
}
export function validateIngredientRows(input:unknown,b:string,products:readonly Row[],options:readonly Row[],sales:readonly Row[]):Row[]{
 if(!Array.isArray(input))throw Error("Missing ingredient records.");
 const ids=new Set<number>(),pids=new Set(products.map(p=>p.id)),sold=new Set(sales.map(p=>p.product_id)),priced=new Set(options.map(p=>p.product_id));
 for(const row of input){
  if(!row||typeof row!=="object"||Object.keys(row).length!==2||row.business_id!==b||!Number.isSafeInteger(row.product_id)||row.product_id<=0||!pids.has(row.product_id)||ids.has(row.product_id)||sold.has(row.product_id)||priced.has(row.product_id))throw Error("Invalid ingredient-only inventory record.");
  const p=products.find(p=>p.id===row.product_id)!;if(p.allow_value_sale!==0)throw Error("Ingredient-only stock cannot be sold by value.");
  ids.add(row.product_id);
 }
 return input as Row[];
}
export async function insertIngredientRows(db:CheckoutDatabase,rows:readonly Row[]){
 for(const row of rows)await db.runAsync("INSERT INTO ingredient_products(business_id,product_id) VALUES(?,?)",[row.business_id,row.product_id]);
}
export async function deleteIngredientRows(db:CheckoutDatabase,b:string){await db.runAsync("DELETE FROM ingredient_products WHERE business_id=?",[b]);}
