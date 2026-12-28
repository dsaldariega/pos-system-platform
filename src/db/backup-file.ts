import * as FS from "expo-file-system/legacy";
import {assertBackupFileSize,assertBackupTextSize,serializeBackupFile} from "./backup-size";
import type {Backup} from "./backup-format";

/** Check picker metadata and actual file size before allocating the JSON string. */
export async function readBackupFile(uri:string,pickerSize?:number){
 assertBackupFileSize(pickerSize);
 const info=await FS.getInfoAsync(uri);
 if(!info.exists||info.isDirectory)throw Error("Backup file unavailable.");
 assertBackupFileSize(info.size);
 const text=await FS.readAsStringAsync(uri);
 assertBackupTextSize(text);
 return JSON.parse(text) as unknown;
}

/** A recovery file must be restorable before any destructive operation proceeds. */
export async function writeBackupFile(uri:string,backup:Backup){
 const text=serializeBackupFile(backup);
 try{
  await FS.writeAsStringAsync(uri,text);
  const info=await FS.getInfoAsync(uri);
  if(!info.exists||info.isDirectory)throw Error("Backup could not be saved.");
  assertBackupFileSize(info.size);
 }catch(e){
  await FS.deleteAsync(uri,{idempotent:true}).catch(()=>{});
  throw e;
 }
 return uri;
}
