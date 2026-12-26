import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
export const KITCHEN_COLUMNS=["business_id","sale_id","status","updated_at"] as const;
export const kitchenStates=["received","preparing","ready","completed"] as const;
export type KitchenState=typeof kitchenStates[number];
export async function createKitchenSchema(db:MigrationDatabase){await db.execAsync("CREATE TABLE IF NOT EXISTS kitchen_orders(business_id TEXT NOT NULL,sale_id INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN ('received','preparing','ready','completed')),updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(business_id,sale_id),FOREIGN KEY(business_id,sale_id) REFERENCES universal_sales(business_id,id))");}
export async function createKitchenOrder(db:CheckoutDatabase,b:string,sale:number){await db.runAsync("INSERT INTO kitchen_orders(business_id,sale_id,status) VALUES(?,?,'received')",[b,sale]);}
export async function readKitchenRows(db:CheckoutDatabase,b:string){return db.getAllAsync<Row>("SELECT "+KITCHEN_COLUMNS.join(",")+" FROM kitchen_orders WHERE business_id=? ORDER BY sale_id",[b]);}
export async function kitchenQueue(db:CheckoutDatabase,b:string){
 const tickets=await db.getAllAsync<{sale_id:number;invoice_no:string;status:KitchenState;created_at:string}>("SELECT k.sale_id,s.invoice_no,k.status,s.created_at FROM kitchen_orders k JOIN universal_sales s ON s.business_id=k.business_id AND s.id=k.sale_id WHERE k.business_id=? AND k.status<>'completed' ORDER BY k.sale_id",[b]);
 const lines=await db.getAllAsync<{sale_id:number;line_no:number;product_name:string;option_label:string;stock_units:number;stock_unit:string}>("SELECT i.sale_id,i.line_no,i.product_name,i.option_label,i.stock_units,i.stock_unit FROM universal_sale_items i JOIN kitchen_orders k ON k.business_id=i.business_id AND k.sale_id=i.sale_id WHERE k.business_id=? AND k.status<>'completed' ORDER BY i.sale_id,i.line_no",[b]);
 const grouped=new Map<number,typeof lines>();for(const l of lines){const list=grouped.get(l.sale_id)??[];list.push(l);grouped.set(l.sale_id,list);}
 return tickets.map(t=>({...t,lines:grouped.get(t.sale_id)??[]}));
}
export async function advanceKitchenOrder(db:CheckoutDatabase,b:string,sale:number,expected:KitchenState){
 const next=kitchenStates[kitchenStates.indexOf(expected)+1];
 if(!kitchenStates.includes(expected)||expected==="completed"||!next)throw Error("Invalid kitchen transition.");
 await db.execAsync("BEGIN IMMEDIATE");try{
 const row=await db.getFirstAsync<{status:KitchenState}>("SELECT status FROM kitchen_orders WHERE business_id=? AND sale_id=?",[b,sale]);
 if(!row)throw Error("Kitchen order not found.");
 if(row.status!==next){if(row.status!==expected)throw Error("Order status changed. Refresh the queue.");await db.runAsync("UPDATE kitchen_orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE business_id=? AND sale_id=?",[next,b,sale]);}
 await db.execAsync("COMMIT");return next;
 }catch(e){try{await db.execAsync("ROLLBACK");}catch{}throw e;}
}
export function validateKitchenRows(input:unknown,b:string,sales:readonly Row[]):Row[]{
 if(!Array.isArray(input))throw Error("Invalid kitchen records.");
 const ids=new Set(sales.map(s=>s.id)),seen=new Set<number>();
 for(const r of input){if(!r||typeof r!=="object"||Object.keys(r).length!==4||r.business_id!==b||!Number.isSafeInteger(r.sale_id)||!ids.has(r.sale_id)||seen.has(r.sale_id)||!kitchenStates.includes(r.status)||typeof r.updated_at!=="string"||!r.updated_at.trim())throw Error("Invalid kitchen ticket.");seen.add(r.sale_id);}
 return input as Row[];
}
export async function insertKitchenRows(db:CheckoutDatabase,rows:readonly Row[]){for(const r of rows)await db.runAsync("INSERT INTO kitchen_orders(business_id,sale_id,status,updated_at) VALUES(?,?,?,?)",[r.business_id,r.sale_id,r.status,r.updated_at]);}
export async function deleteKitchenRows(db:CheckoutDatabase,b:string){await db.runAsync("DELETE FROM kitchen_orders WHERE business_id=?",[b]);}
