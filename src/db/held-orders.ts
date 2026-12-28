import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase,CheckoutLine} from "./universal-checkout";
import {readPendingCheckout} from "./pending-checkout";
export type HeldOrderBackup={business_id:string;id:number;created_at:string;lines_json:string;total_centavos:number};
export type HeldOrder={id:number;created_at:string;lines:CheckoutLine[];totalCentavos:number};
export async function createHeldOrderSchema(db:MigrationDatabase){
 await db.execAsync("CREATE TABLE IF NOT EXISTS held_orders(id INTEGER PRIMARY KEY AUTOINCREMENT,business_id TEXT NOT NULL REFERENCES business_profiles(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,lines_json TEXT NOT NULL,total_centavos INTEGER NOT NULL CHECK(total_centavos>=0))");
 await db.execAsync("CREATE INDEX IF NOT EXISTS idx_held_orders_business ON held_orders(business_id,id)");
}
export async function listHeldOrders(db:CheckoutDatabase,businessId:string):Promise<HeldOrder[]>{
 const rows=await db.getAllAsync<{id:number;created_at:string;lines_json:string;total_centavos:number}>("SELECT id,created_at,lines_json,total_centavos FROM held_orders WHERE business_id=? ORDER BY id DESC",[businessId]);
 return rows.map(r=>({id:r.id,created_at:r.created_at,lines:JSON.parse(r.lines_json),totalCentavos:r.total_centavos}));
}
export async function holdOrder(db:CheckoutDatabase,businessId:string,lines:readonly CheckoutLine[],total:number,id?:number){
 if(!lines.length||lines.length>500||!Number.isSafeInteger(total)||total<0)throw Error("Invalid held order.");
 if(!(await db.getFirstAsync("SELECT id FROM business_profiles WHERE id=? AND operational_engine='universal'",[businessId])))throw Error("POS unavailable.");
 if(await readPendingCheckout(db,businessId))throw Error("Resolve the pending checkout first.");
 const json=JSON.stringify(lines);
 if(json.length>500000)throw Error("Order is too large to hold.");
 if(id!==undefined){
  if(!(await db.getFirstAsync("SELECT id FROM held_orders WHERE business_id=? AND id=?",[businessId,id])))throw Error("Held order unavailable.");
  await db.runAsync("UPDATE held_orders SET lines_json=?,total_centavos=? WHERE business_id=? AND id=?",[json,total,businessId,id]);return;
 }
 if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM held_orders WHERE business_id=?",[businessId]))!.n>=50)throw Error("Maximum 50 held orders. Resume or discard an order first.");
 await db.runAsync("INSERT INTO held_orders(business_id,lines_json,total_centavos) VALUES(?,?,?)",[businessId,json,total]);
}
export async function removeHeldOrder(db:CheckoutDatabase,businessId:string,id:number){
 if(await readPendingCheckout(db,businessId))throw Error("Resolve the pending checkout first.");
 if(!(await db.getFirstAsync("SELECT id FROM held_orders WHERE business_id=? AND id=?",[businessId,id])))throw Error("Held order unavailable.");
 await db.runAsync("DELETE FROM held_orders WHERE business_id=? AND id=?",[businessId,id]);
}

export async function readHeldBackup(db:CheckoutDatabase,businessId:string){return db.getAllAsync<HeldOrderBackup>("SELECT business_id,id,created_at,lines_json,total_centavos FROM held_orders WHERE business_id=? ORDER BY id",[businessId]);}
export function validateHeldBackup(input:unknown,businessId:string,products:readonly {id:unknown}[]):HeldOrderBackup[]{
 if(!Array.isArray(input)||!input.length||input.length>50)throw Error("Invalid held order backup.");
 const ids=new Set<number>(),productIds=new Set(products.map(p=>p.id));
 for(const r of input){
  if(!r||typeof r!=="object"||Object.keys(r).length!==5||r.business_id!==businessId||!Number.isSafeInteger(r.id)||r.id<=0||ids.has(r.id)||typeof r.created_at!=="string"||!Number.isFinite(Date.parse(r.created_at))||!Number.isSafeInteger(r.total_centavos)||r.total_centavos<0||typeof r.lines_json!=="string"||r.lines_json.length>500000)throw Error("Invalid held order backup row.");
  ids.add(r.id);const lines=JSON.parse(r.lines_json);
  if(!Array.isArray(lines)||!lines.length||lines.length>500)throw Error("Invalid held order lines.");
  for(const l of lines)if(!l||typeof l!=="object"||!productIds.has(l.productId)||typeof l.optionId!=="string"||!l.optionId||!Number.isSafeInteger(l.inputUnits)||l.inputUnits<=0||!Number.isSafeInteger(l.expectedPriceCentavos)||l.expectedPriceCentavos<0||!["quantity","value"].includes(l.mode)||["expectedStockPerOption","expectedQuantityScale"].some(k=>l[k]!==undefined&&(!Number.isSafeInteger(l[k])||l[k]<=0))||l.serials!==undefined&&(!Array.isArray(l.serials)||l.serials.some((s:unknown)=>typeof s!=="string"))||l.modifierSelections!==undefined&&(!Array.isArray(l.modifierSelections)||l.modifierSelections.some((s:{groupId?:unknown;choiceIds?:unknown})=>!s||typeof s.groupId!=="string"||!Array.isArray(s.choiceIds)||s.choiceIds.some((v:unknown)=>typeof v!=="string"))))throw Error("Invalid held order line.");
 }
 return input as HeldOrderBackup[];
}
export async function insertHeldBackup(db:CheckoutDatabase,rows:readonly HeldOrderBackup[]){for(const r of rows)await db.runAsync("INSERT INTO held_orders(id,business_id,created_at,lines_json,total_centavos) VALUES(?,?,?,?,?)",[r.id,r.business_id,r.created_at,r.lines_json,r.total_centavos]);}
