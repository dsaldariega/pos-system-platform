import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
export type CheckoutFeedback={sound:boolean;vibration:boolean};
export const DEFAULT_CHECKOUT_FEEDBACK:Readonly<CheckoutFeedback>={sound:false,vibration:false};
export async function createCheckoutFeedbackSchema(db:MigrationDatabase){
 await db.execAsync("CREATE TABLE IF NOT EXISTS checkout_feedback (business_id TEXT PRIMARY KEY NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,sound INTEGER NOT NULL CHECK(sound IN (0,1)),vibration INTEGER NOT NULL CHECK(vibration IN (0,1)))");
}
async function assertBusiness(db:CheckoutDatabase,id:string){
 const rows=await db.getAllAsync<{id:string}>("SELECT id FROM business_profiles LIMIT 2");
 if(rows.length!==1||rows[0].id!==id)throw Error("Active business changed.");
}
export async function readCheckoutFeedback(db:CheckoutDatabase,id:string):Promise<CheckoutFeedback>{
 await assertBusiness(db,id);
 const row=await db.getFirstAsync<{sound:number;vibration:number}>("SELECT sound,vibration FROM checkout_feedback WHERE business_id=?",[id]);
 return row?{sound:row.sound===1,vibration:row.vibration===1}:{...DEFAULT_CHECKOUT_FEEDBACK};
}
export async function writeCheckoutFeedback(db:CheckoutDatabase,id:string,value:CheckoutFeedback){
 await assertBusiness(db,id);
 if(typeof value.sound!=="boolean"||typeof value.vibration!=="boolean")throw Error("Invalid feedback preferences.");
 await db.runAsync("INSERT INTO checkout_feedback(business_id,sound,vibration) VALUES(?,?,?) ON CONFLICT(business_id) DO UPDATE SET sound=excluded.sound,vibration=excluded.vibration",[id,Number(value.sound),Number(value.vibration)]);
}
