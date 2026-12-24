import * as FS from "expo-file-system/legacy";
import {getDb} from "./database";
import {serializeWrite} from "./write-queue";
import {validateBackup,type Backup} from "./backup-format";
import {snapshotBackup,replaceBusinessRecords} from "./recovery-core";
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
 // Current production host cannot open a universal business yet.
 if((b.schemaVersion===6||b.schemaVersion===8)&&b.tables.business_profiles[0].template_id!=="general-retail")throw Error("Unsupported universal template.");
 if(!FS.documentDirectory)throw Error("Local storage unavailable.");
 const dir=FS.documentDirectory+"restore-"+Date.now()+"/";
 await FS.makeDirectoryAsync(dir,{intermediates:true});
 const remap=new Map<string,string>();
 try{
  let i=0;
  for(const [uri,data] of Object.entries(b.images)){const path=dir+(++i)+".jpg";await FS.writeAsStringAsync(path,data,{encoding:FS.EncodingType.Base64});remap.set(uri,path);}
  const db=await getDb();
  await serializeWrite(()=>db.withTransactionAsync(async()=>{await replaceBusinessRecords(db,b,businessId,remap);}));
 }catch(e){await FS.deleteAsync(dir,{idempotent:true}).catch(()=>{});throw e;}
}
