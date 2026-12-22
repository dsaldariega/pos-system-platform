import {getDb} from "./database";
import {serializeWrite} from "./write-queue";
import {snapshotBackup,deleteBusinessRecords} from "./recovery-core";
import * as FS from "expo-file-system/legacy";
/** Hold the shared write queue and database transaction through recovery snapshot and deletion. */
export async function resetBusiness(businessId:string,confirmation:string,allowMissingImages=false){
 if(confirmation!=="RESET POS")throw Error("Type RESET POS to confirm.");
 if(!FS.documentDirectory)throw Error("Storage unavailable.");
 const uri=FS.documentDirectory+"unipos-before-reset-"+Date.now()+".json";
 const db=await getDb();
 await serializeWrite(()=>db.withTransactionAsync(async()=>{
  const backup=await snapshotBackup(db,path=>FS.readAsStringAsync(path,{encoding:FS.EncodingType.Base64}));
  if(backup.omittedImages?.length&&!allowMissingImages)throw Error("Recovery backup has "+backup.omittedImages.length+" unreadable image reference(s). No records were deleted. Confirm that unavailable images may be omitted and retry.");
  if(backup.tables.business_profiles[0].id!==businessId)throw Error("Business mismatch.");
  await FS.writeAsStringAsync(uri,JSON.stringify(backup));
  await deleteBusinessRecords(db,businessId);
 }));
 return uri;
}
