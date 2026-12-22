import {assertUniversalTablesEmpty} from "./universal-schema";
import {getDb} from "./database";
import {serializeWrite} from "./write-queue";
import {exportBackup} from "./backup-repository";
import * as FS from "expo-file-system/legacy";
/** Only reachable through explicit confirmation. Backup must succeed before deleting. */
export async function resetBusiness(businessId:string,confirmation:string,allowMissingImages=false){
 if(confirmation!=="RESET POS")throw Error("Type RESET POS to confirm.");
 const backup=await exportBackup();
 if(backup.omittedImages?.length&&!allowMissingImages)throw Error("Recovery backup has "+backup.omittedImages.length+" unreadable image reference(s). No records were deleted. Confirm that unavailable images may be omitted and retry.");
 if(backup.tables.business_profiles[0].id!==businessId)throw Error("Business mismatch.");
 if(!FS.documentDirectory)throw Error("Storage unavailable.");
 const uri=FS.documentDirectory+"unipos-before-reset-"+Date.now()+".json";
 await FS.writeAsStringAsync(uri,JSON.stringify(backup));
 const db=await getDb();
 await serializeWrite(()=>db.withTransactionAsync(async()=>{
  await assertUniversalTablesEmpty(db);
  const profiles=await db.getAllAsync<{id:string}>("SELECT id FROM business_profiles");
  if(profiles.length!==1||profiles[0].id!==businessId)throw Error("Business changed.");
  for(const table of ["sale_items","audit_logs","sales","products","business_categories","business_settings"])await db.runAsync("DELETE FROM "+table+" WHERE business_id=?",[businessId]);
  await db.execAsync("DROP TRIGGER protect_business_profile_delete");
  await db.runAsync("DELETE FROM business_profiles WHERE id=?",[businessId]);
  await db.execAsync("CREATE TRIGGER protect_business_profile_delete BEFORE DELETE ON business_profiles BEGIN SELECT RAISE(ABORT,'Business deletion is not supported'); END;");
  if((await db.getAllAsync("PRAGMA foreign_key_check")).length)throw Error("Reset integrity failure.");
 }));
 return uri;
}
