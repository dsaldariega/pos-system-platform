import {getDb} from "./database";
import {serializeWrite} from "./write-queue";
import {activateAgriVetCutover} from "./agrivet-cutover";

/** Startup-only cutover. The caller must not mount any operational screen before this settles. */
export async function upgradeExistingAgriVet(businessId:string){
 const db=await getDb();
 return serializeWrite(async()=>{
  const current=await db.getFirstAsync<{operational_engine:string}>("SELECT operational_engine FROM business_profiles WHERE id=?",[businessId]);
  if(current?.operational_engine==="universal")return;
  await activateAgriVetCutover(db,businessId,async()=>{
   const main=(await db.getAllAsync<{name:string;file:string}>("PRAGMA database_list")).find(r=>r.name==="main");
   if(!main?.file)throw Error("Cannot locate local database for upgrade recovery.");
   const token=(await db.getFirstAsync<{id:string}>("SELECT lower(hex(randomblob(16))) id"))?.id;
   if(!token||!/^[a-f0-9]{32}$/.test(token))throw Error("Cannot allocate upgrade recovery file.");
   const snapshot=main.file+".pre-universal-"+token+".sqlite";
   await db.runAsync("VACUUM INTO ?",[snapshot]);
   await db.runAsync("ATTACH DATABASE ? AS upgrade_snapshot",[snapshot]);
   try{
    const checks=await db.getAllAsync<{integrity_check:string}>("PRAGMA upgrade_snapshot.integrity_check");
    if(checks.length!==1||checks[0].integrity_check!=="ok")throw Error("Upgrade recovery copy is invalid.");
    if((await db.getAllAsync("PRAGMA upgrade_snapshot.foreign_key_check")).length)throw Error("Upgrade recovery relationships are invalid.");
    for(const table of ["business_profiles","business_settings","business_categories","products","sales","sale_items","audit_logs","legacy_checkout_receipts","pos_favorites","checkout_feedback"]){
     const live=await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM main."+table);
     const saved=await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM upgrade_snapshot."+table);
     if(!live||!saved||live.n!==saved.n)throw Error("Upgrade recovery count mismatch: "+table);
    }
   }finally{await db.execAsync("DETACH DATABASE upgrade_snapshot");}
  },"UPGRADE POS");
 });
}
