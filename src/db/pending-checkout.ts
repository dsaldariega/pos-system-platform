import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase,CheckoutRequest} from "./universal-checkout";
export type PendingCheckout=Omit<CheckoutRequest,"businessId">&{heldOrderId?:number};
export async function createPendingCheckoutSchema(db:MigrationDatabase){
 await db.execAsync("CREATE TABLE IF NOT EXISTS pending_checkouts(business_id TEXT PRIMARY KEY REFERENCES business_profiles(id),request_id TEXT NOT NULL,request_json TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
}
export async function readPendingCheckout(db:CheckoutDatabase,businessId:string):Promise<PendingCheckout|null>{
 const row=await db.getFirstAsync<{request_id:string;request_json:string}>("SELECT request_id,request_json FROM pending_checkouts WHERE business_id=?",[businessId]);
 if(!row)return null;
 const p=JSON.parse(row.request_json) as PendingCheckout;
 if(!p||p.requestId!==row.request_id||!Array.isArray(p.lines)||!p.lines.length||!Number.isSafeInteger(p.tenderCentavos)||p.tenderCentavos<0||(!p.settlement&&p.tenderCentavos===0))throw Error("Invalid pending checkout. Recovery required.");
 return p;
}
/** Caller serializes on its exclusive connection. Never overwrite an uncertain sale. */
export async function savePendingCheckout(db:CheckoutDatabase,businessId:string,p:PendingCheckout){
 if(!(await db.getFirstAsync("SELECT id FROM business_profiles WHERE id=? AND operational_engine='universal'",[businessId])))throw Error("Universal checkout is not active.");
 if(p.heldOrderId!==undefined&&(!Number.isSafeInteger(p.heldOrderId)||!(await db.getFirstAsync("SELECT id FROM held_orders WHERE business_id=? AND id=?",[businessId,p.heldOrderId]))))throw Error("Held order unavailable.");
 const snapshot=JSON.stringify(p);
 const existing=await readPendingCheckout(db,businessId);
 if(existing){if(JSON.stringify(existing)!==snapshot)throw Error("Resolve the existing checkout first.");return;}
 await db.runAsync("INSERT INTO pending_checkouts(business_id,request_id,request_json) VALUES(?,?,?)",[businessId,p.requestId,snapshot]);
}
/** Safe only after confirmed receipt or explicit cancellation with no matching committed sale. */
export async function resolvePendingCheckout(db:CheckoutDatabase,businessId:string,requestId:string,cancel=false){
 const existing=await readPendingCheckout(db,businessId);
 if(existing&&existing.requestId!==requestId)throw Error("Pending request changed.");
 const committed=await db.getFirstAsync("SELECT id FROM universal_sales WHERE business_id=? AND request_id=?",[businessId,requestId]);
 if(cancel?!!committed:!committed)throw Error(cancel?"Sale already saved. Retry to retrieve the receipt.":"Sale not confirmed.");
 if(existing){
  await db.execAsync("BEGIN IMMEDIATE");
  try{
   if(!cancel&&existing.heldOrderId!==undefined)await db.runAsync("DELETE FROM held_orders WHERE business_id=? AND id=?",[businessId,existing.heldOrderId]);
   await db.runAsync("DELETE FROM pending_checkouts WHERE business_id=? AND request_id=?",[businessId,requestId]);
   await db.execAsync("COMMIT");
  }catch(e){try{await db.execAsync("ROLLBACK");}catch{}throw e;}
 }
}
