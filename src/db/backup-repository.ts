import {isPieceTemplate} from "../templates/types";
import {ENABLE_AGRIVET_UPGRADE} from "../platform/release";
import * as FS from "expo-file-system/legacy";
import {getDb} from "./database";
import {serializeWrite} from "./write-queue";
import {validateBackup,type Backup,type Row} from "./backup-format";
import {snapshotBackup,replaceBusinessRecords,assertRestoreIdentity,assertNoPending,backupEngine} from "./recovery-core";
/** All live writers must share serializeWrite; canonical host is not activated yet. */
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
 const b=validateBackup(JSON.parse(JSON.stringify(input)));
 if(businessId!==null&&b.tables.business_profiles[0].id!==businessId)throw Error("Backup belongs to a different business.");
 // Universal AgriVet recovery remains gated until the matching operational host is enabled.
 if(backupEngine(b)==="universal"&&!isPieceTemplate(b.tables.business_profiles[0].template_id)&&!ENABLE_AGRIVET_UPGRADE)throw Error("Unsupported universal template.");
 const db=await getDb();
 await serializeWrite(async()=>{await assertNoPending(db);assertRestoreIdentity(b,await db.getAllAsync<Row>("SELECT id,template_id,currency,operational_engine FROM business_profiles"),businessId);});
 if(!FS.documentDirectory)throw Error("Local storage unavailable.");
 const dir=FS.documentDirectory+"restore-"+Date.now()+"/";
 await FS.makeDirectoryAsync(dir,{intermediates:true});
 const remap=new Map<string,string>();
 try{
  let i=0;
  for(const [uri,data] of Object.entries(b.images)){const path=dir+(++i)+".jpg";await FS.writeAsStringAsync(path,data,{encoding:FS.EncodingType.Base64});remap.set(uri,path);}
  await serializeWrite(()=>db.withTransactionAsync(async()=>{await replaceBusinessRecords(db,b,businessId,remap);}));
 }catch(e){await FS.deleteAsync(dir,{idempotent:true}).catch(()=>{});throw e;}
}
