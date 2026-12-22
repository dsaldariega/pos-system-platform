import {UNIVERSAL_BACKUP_COLUMNS,universalNames,emptyUniversalTables} from "./universal-backup";
import {assertUniversalTablesEmpty} from "./universal-schema";
import {collectBackupImages} from "./backup-images";
import * as FS from "expo-file-system/legacy";
import { getDb } from "./database";
import { serializeWrite } from "./write-queue";
import { BACKUP_TABLES,validateBackup,type Backup,type TableName,type Row } from "./backup-format";
import { validateAppearance } from "../theme/custom";
const names=Object.keys(BACKUP_TABLES) as TableName[];
export async function exportBackup():Promise<Backup>{
 const db=await getDb();
 const universal=emptyUniversalTables();
 const tables=await serializeWrite(async()=>{
  const result={} as Backup["tables"];
  await db.withTransactionAsync(async()=>{if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM business_profiles WHERE operational_engine<>'legacy'"))?.n)throw Error("Universal business recovery integration is not yet available.");for(const table of names)result[table]=await db.getAllAsync<Row>("SELECT "+BACKUP_TABLES[table].join(",")+" FROM "+table);for(const table of universalNames)universal[table]=await db.getAllAsync<Row>("SELECT "+UNIVERSAL_BACKUP_COLUMNS[table].join(",")+" FROM "+table);});
  return result;
 });
 const {images,omitted}=await collectBackupImages({...tables,products:[...tables.products,...universal.universal_products]},uri=>FS.readAsStringAsync(uri,{encoding:FS.EncodingType.Base64}));
 return validateBackup({format:"unipos-backup",version:1,schemaVersion:universalNames.some(t=>universal[t].length)?4:2,...(universalNames.some(t=>universal[t].length)?{universal}:{}),createdAt:new Date().toISOString(),tables,images,omittedImages:omitted});

}
/** Restore the same business or recover onto a completely empty installation. */
export async function restoreBackup(input:unknown,businessId:string|null){
 const b=validateBackup(input);
 if(b.schemaVersion!==2&&b.universal&&universalNames.some(t=>b.universal![t].length))throw Error("This backup contains universal POS records. Restore requires the upcoming universal operational engine.");
 const p=b.tables.business_profiles[0],s=b.tables.business_settings[0];
 if(businessId!==null&&p.id!==businessId)throw Error("Backup belongs to a different business.");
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
   await assertUniversalTablesEmpty(db);
   if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM business_profiles WHERE operational_engine<>'legacy'"))?.n)throw Error("Universal business recovery integration is not yet available.");
   const current=await db.getAllAsync<Row>("SELECT id,template_id,currency FROM business_profiles");
   const target=String(p.id);
   if(businessId===null){
    if(current.length)throw Error("Fresh restore requires an unconfigured business.");
    for(const table of ["sale_items","audit_logs","sales","products","business_categories","business_settings"] as const){const count=await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM "+table);if(count?.n)throw Error("Fresh restore requires an empty database.");}
    await db.runAsync("INSERT INTO business_profiles(id,name,logo_uri,address,contact,template_id,currency,created_at) VALUES(?,?,?,?,?,?,?,?)",[target,p.name,typeof p.logo_uri==="string"?remap.get(p.logo_uri)??null:null,p.address,p.contact,p.template_id,p.currency,p.created_at]);
    await db.runAsync("INSERT INTO business_settings(business_id,template_version,layout_id,appearance_json) VALUES(?,?,?,?)",[target,s.template_version,s.layout_id,s.appearance_json]);
   }else{
   if(current.length!==1||current[0].id!==businessId||current[0].template_id!==p.template_id||current[0].currency!==p.currency)throw Error("Business identity mismatch.");
   for(const table of ["sale_items","audit_logs","sales","products","business_categories"] as const)await db.runAsync("DELETE FROM "+table+" WHERE business_id=?",[businessId]);
   await db.runAsync("UPDATE business_profiles SET name=?,logo_uri=?,address=?,contact=?,created_at=? WHERE id=?",[p.name,typeof p.logo_uri==="string"?remap.get(p.logo_uri)??null:null,p.address,p.contact,p.created_at,businessId]);
   await db.runAsync("UPDATE business_settings SET template_version=?,layout_id=?,appearance_json=? WHERE business_id=?",[s.template_version,s.layout_id,s.appearance_json,businessId]);
   }
   for(const table of ["business_categories","products","sales","sale_items","audit_logs"] as const){
    const cols=BACKUP_TABLES[table];
    for(const row of b.tables[table])await db.runAsync("INSERT INTO "+table+"("+cols.join(",")+") VALUES("+cols.map(()=>"?").join(",")+")",cols.map(c=>c==="image_uri"&&typeof row[c]==="string"?remap.get(String(row[c]))??null:row[c]));
   }
   if((await db.getAllAsync("PRAGMA foreign_key_check")).length)throw Error("Backup relationship validation failed.");
  }));
 }catch(e){await FS.deleteAsync(dir,{idempotent:true}).catch(()=>{});throw e;}
}
