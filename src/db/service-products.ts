import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
export async function createServiceSchema(db:MigrationDatabase){await db.execAsync("CREATE TABLE IF NOT EXISTS service_products(business_id TEXT NOT NULL,product_id INTEGER NOT NULL,PRIMARY KEY(business_id,product_id),FOREIGN KEY(business_id,product_id) REFERENCES universal_products(business_id,id))");}
export async function isService(db:CheckoutDatabase,b:string,p:number){return !!await db.getFirstAsync("SELECT product_id FROM service_products WHERE business_id=? AND product_id=?",[b,p]);}
export async function readServiceRows(db:CheckoutDatabase,b:string){return db.getAllAsync<Row>("SELECT business_id,product_id FROM service_products WHERE business_id=? ORDER BY product_id",[b]);}
export async function insertServiceRows(db:CheckoutDatabase,rows:readonly Row[]){for(const row of rows)await db.runAsync("INSERT INTO service_products(business_id,product_id) VALUES(?,?)",[row.business_id,row.product_id]);}
export async function deleteServiceRows(db:CheckoutDatabase,b:string){await db.runAsync("DELETE FROM service_products WHERE business_id=?",[b]);}
export function validateServiceRows(input:unknown,b:string,products:readonly Row[],options:readonly Row[],movements:readonly Row[],incompatible:readonly Row[]):Row[]{
 if(!Array.isArray(input))throw Error("Missing service records.");
 const byId=new Map(products.map(p=>[p.id,p])),blocked=new Set([...movements,...incompatible].map(p=>p.product_id)),seen=new Set<number>();
 for(const row of input){if(!row||typeof row!=="object"||Object.keys(row).length!==2||row.business_id!==b||!Number.isSafeInteger(row.product_id)||row.product_id<=0||seen.has(row.product_id)||blocked.has(row.product_id))throw Error("Invalid service record.");
 const p=byId.get(row.product_id),opts=options.filter(o=>o.product_id===row.product_id);
 if(!p||p.stock_unit!=="piece"||p.stock_units!==0||p.low_stock_units!==0||p.allow_value_sale!==0||p.batch_number!==null||p.expiry_date!==null||opts.length!==1||opts[0].id!=="piece"||opts[0].stock_per_option!==1||opts[0].quantity_scale!==1)throw Error("Invalid service configuration.");seen.add(row.product_id);}
 return input as Row[];
}
