import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase,CheckoutLine} from "./universal-checkout";
import {readPendingCheckout} from "./pending-checkout";
export type HeldOrder={id:number;created_at:string;lines:CheckoutLine[];totalCentavos:number};
export async function createHeldOrderSchema(db:MigrationDatabase){
 await db.execAsync("CREATE TABLE IF NOT EXISTS held_orders(id INTEGER PRIMARY KEY AUTOINCREMENT,business_id TEXT NOT NULL REFERENCES business_profiles(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,lines_json TEXT NOT NULL,total_centavos INTEGER NOT NULL CHECK(total_centavos>=0))");
 await db.execAsync("CREATE INDEX IF NOT EXISTS idx_held_orders_business ON held_orders(business_id,id)");
}
export async function listHeldOrders(db:CheckoutDatabase,businessId:string):Promise<HeldOrder[]>{
 const rows=await db.getAllAsync<{id:number;created_at:string;lines_json:string;total_centavos:number}>("SELECT id,created_at,lines_json,total_centavos FROM held_orders WHERE business_id=? ORDER BY id DESC",[businessId]);
 return rows.map(r=>({id:r.id,created_at:r.created_at,lines:JSON.parse(r.lines_json),totalCentavos:r.total_centavos}));
}
export async function holdOrder(db:CheckoutDatabase,businessId:string,lines:readonly CheckoutLine[],total:number){
 if(!lines.length||lines.length>500||!Number.isSafeInteger(total)||total<0)throw Error("Invalid held order.");
 if(!(await db.getFirstAsync("SELECT id FROM business_profiles WHERE id=? AND operational_engine='universal'",[businessId])))throw Error("POS unavailable.");
 if(await readPendingCheckout(db,businessId))throw Error("Resolve the pending checkout first.");
 const json=JSON.stringify(lines);
 if(json.length>500000)throw Error("Order is too large to hold.");
 if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM held_orders WHERE business_id=?",[businessId]))!.n>=50)throw Error("Maximum 50 held orders. Resume or discard an order first.");
 await db.runAsync("INSERT INTO held_orders(business_id,lines_json,total_centavos) VALUES(?,?,?)",[businessId,json,total]);
}
export async function removeHeldOrder(db:CheckoutDatabase,businessId:string,id:number){
 if(await readPendingCheckout(db,businessId))throw Error("Resolve the pending checkout first.");
 if(!(await db.getFirstAsync("SELECT id FROM held_orders WHERE business_id=? AND id=?",[businessId,id])))throw Error("Held order unavailable.");
 await db.runAsync("DELETE FROM held_orders WHERE business_id=? AND id=?",[businessId,id]);
}
