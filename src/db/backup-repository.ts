import * as FS from "expo-file-system/legacy";
import { getDb } from "./database";
import { serializeWrite } from "./write-queue";
import { BACKUP_TABLES,validateBackup,type Backup,type TableName,type Row } from "./backup-format";
import { validateAppearance } from "../theme/custom";
const names=Object.keys(BACKUP_TABLES) as TableName[];
export async function exportBackup():Promise<Backup>{
 const db=await getDb();
 const tables=await serializeWrite(async()=>{
  const result={} as Backup["tables"];
  await db.withTransactionAsync(async()=>{for(const table of names)result[table]=await db.getAllAsync<Row>("SELECT "+BACKUP_TABLES[table].join(",")+" FROM "+table);});
  return result;
 });
 const images:Record<string,string>=Object.create(null);
 for(const row of [...tables.business_profiles,...tables.products]){
  const uri=row.logo_uri??row.image_uri;
  if(typeof uri==="string"&&!Object.hasOwn(images,uri))images[uri]=await FS.readAsStringAsync(uri,{encoding:FS.EncodingType.Base64});
 }
 return validateBackup({format:"unipos-backup",version:1,schemaVersion:2,createdAt:new Date().toISOString(),tables,images});
}
/** Restore only into the same business; preserve the locked identity. Caller must clear operational UI. */
export async function restoreBackup(input:unknown,businessId:string){
 const b=validateBackup(input);
 const p=b.tables.business_profiles[0],s=b.tables.business_settings[0];
 if(p.id!==businessId)throw Error("Backup belongs to a different business.");
 validateAppearance(JSON.parse(String(s.appearance_json)));
 if(s.layout_id!=="product-grid"&&s.layout_id!=="compact-list")throw Error("Invalid layout.");
 if(!FS.documentDirectory)throw Error("Local storage unavailable.");
 const dir=FS.documentDirectory+"restore-"+Date.now()+"/";
 await FS.makeDirectoryAsync(dir,{intermediates:true});
 const remap=new Map<string,string>();
 try{
  let i=0;
  for(const [uri,data] of Object.entries(b.images)){const path=dir+(++i)+".jpg";await FS.writeAsStringAsync(path,data,{encoding:FS.EncodingType.Base64});remap.set(uri,path);}
  const db=await getDb();
  await serializeWrite(()=>db.withTransactionAsync(async()=>{
   const current=await db.getFirstAsync<Row>("SELECT id,template_id,currency FROM business_profiles WHERE id=?",[businessId]);
   if(!current||current.template_id!==p.template_id||current.currency!==p.currency)throw Error("Business identity mismatch.");
   for(const table of ["sale_items","audit_logs","sales","products","business_categories"] as const)await db.runAsync("DELETE FROM "+table+" WHERE business_id=?",[businessId]);
   await db.runAsync("UPDATE business_profiles SET name=?,logo_uri=?,address=?,contact=?,created_at=? WHERE id=?",[p.name,typeof p.logo_uri==="string"?remap.get(p.logo_uri)??null:null,p.address,p.contact,p.created_at,businessId]);
   await db.runAsync("UPDATE business_settings SET template_version=?,layout_id=?,appearance_json=? WHERE business_id=?",[s.template_version,s.layout_id,s.appearance_json,businessId]);
   for(const table of ["business_categories","products","sales","sale_items","audit_logs"] as const){
    const cols=BACKUP_TABLES[table];
    for(const row of b.tables[table])await db.runAsync("INSERT INTO "+table+"("+cols.join(",")+") VALUES("+cols.map(()=>"?").join(",")+")",cols.map(c=>c==="image_uri"&&typeof row[c]==="string"?remap.get(String(row[c]))??null:row[c]));
   }
   if((await db.getAllAsync("PRAGMA foreign_key_check")).length)throw Error("Backup relationship validation failed.");
  }));
 }catch(e){await FS.deleteAsync(dir,{idempotent:true}).catch(()=>{});throw e;}
}
