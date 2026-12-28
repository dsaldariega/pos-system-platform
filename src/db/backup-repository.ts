import {invalidateReceiptFiles} from "../features/receipts/receipt-files";
import {serializeBackupFile} from "./backup-size";
import {normalizeBackupForUniversal} from "./upgrade-backup";
import * as FS from "expo-file-system/legacy";
import {getDb} from "./database";
import {serializeWrite} from "./write-queue";
import {validateBackup,type Backup,type Row} from "./backup-format";
import {snapshotBackup,replaceBusinessRecords,assertRestoreIdentity,assertNoPending} from "./recovery-core";
/** All live writers and canonical reads share serializeWrite. */
export async function exportBackup():Promise<Backup>{
 const db=await getDb();
 return serializeWrite(async()=>{
  let result:Backup|undefined;
  await db.withTransactionAsync(async()=>{result=await snapshotBackup(db,uri=>FS.readAsStringAsync(uri,{encoding:FS.EncodingType.Base64}));});
  if(!result)throw Error("Backup snapshot unavailable.");
  return result;
 });
}
export async function restoreBackup(input:unknown,businessId:string|null){
 const original=validateBackup(JSON.parse(serializeBackupFile(input)));
 if(businessId!==null&&original.tables.business_profiles[0].id!==businessId)throw Error("Backup belongs to a different business.");
 const db=await getDb();
 // Hold the same queue through identity checks, staging and commit. No other
 // writer can reset or replace the business while restored images are staged.
 await serializeWrite(async()=>{
  await assertNoPending(db);
  const current=await db.getAllAsync<Row>("SELECT id,template_id,currency,operational_engine FROM business_profiles");
  // A blocked historical installation can restore its original format; fresh and universal targets import into universal storage.
  const b=businessId!==null&&current[0]?.operational_engine==="legacy"?original:normalizeBackupForUniversal(original);
  assertRestoreIdentity(b,current,businessId);
  if(!FS.documentDirectory)throw Error("Local storage unavailable.");
  const token=(await db.getFirstAsync<{token:string}>("SELECT lower(hex(randomblob(16))) token"))?.token;
  if(!token||!/^[a-f0-9]{32}$/.test(token))throw Error("Cannot allocate unique restore storage.");
  const dir=FS.documentDirectory+"restore-"+Date.now()+"-"+token+"/";
  await FS.makeDirectoryAsync(dir,{intermediates:false});
  const remap=new Map<string,string>();
  try{
   let i=0;
   for(const [uri,data] of Object.entries(b.images)){const path=dir+(++i)+".jpg";await FS.writeAsStringAsync(path,data,{encoding:FS.EncodingType.Base64});remap.set(uri,path);}
   await db.withTransactionAsync(async()=>{await replaceBusinessRecords(db,b,businessId,remap);});
  }catch(e){await FS.deleteAsync(dir,{idempotent:true}).catch(()=>{});throw e;}
  // Never delete restored images because a derived-file cleanup failed after commit.
  await invalidateReceiptFiles();
 });
}
