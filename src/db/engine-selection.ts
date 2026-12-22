import type {MigrationDatabase} from "./migrations";
export type OperationalEngine="legacy"|"universal";
/** Missing explicit selection is legacy; no automatic conversion or activation. */
export async function readEngine(db:Pick<MigrationDatabase,"getAllAsync">,businessId:string):Promise<OperationalEngine>{
 const rows=await db.getAllAsync<{id:string;operational_engine:string}>("SELECT id,operational_engine FROM business_profiles");
 const row=rows.find(r=>r.id===businessId);
 if(!row)throw Error("Business unavailable.");
 if(row.operational_engine!=="legacy"&&row.operational_engine!=="universal")throw Error("Unknown operational engine.");
 return row.operational_engine;
}
export async function addEngineSelection(db:MigrationDatabase){
 const columns=await db.getAllAsync<{name:string}>("PRAGMA table_info(business_profiles)");
 if(!columns.some(c=>c.name==="operational_engine"))await db.execAsync("ALTER TABLE business_profiles ADD COLUMN operational_engine TEXT NOT NULL DEFAULT 'legacy' CHECK(operational_engine IN ('legacy','universal'))");
 // Legacy writes are rejected at SQLite level, even if a stale screen bypasses repository checks.
 for(const table of ["products","sales","sale_items","audit_logs"]){
  for(const action of ["INSERT","UPDATE","DELETE"]){
   const row=action==="INSERT"?"NEW":"OLD";
   await db.execAsync(`CREATE TRIGGER IF NOT EXISTS ${table}_legacy_engine_${action.toLowerCase()} BEFORE ${action} ON ${table} WHEN EXISTS(SELECT 1 FROM business_profiles WHERE id=${row}.business_id AND operational_engine='universal') BEGIN SELECT RAISE(ABORT,'Legacy records are read-only after universal cutover'); END;`);
  }
 }
}
