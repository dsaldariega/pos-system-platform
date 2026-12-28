/** The supported JSON file limit is measured in UTF-8 bytes, not JS code units. */
export const BACKUP_MAX_BYTES=50_000_000;
export function assertBackupFileSize(bytes:number|undefined,limit=BACKUP_MAX_BYTES){
 if(bytes!==undefined&&(!Number.isSafeInteger(bytes)||bytes<0||bytes>limit))throw Error("Backup exceeds the supported 50 MB file limit. No business records were changed.");
}
export function assertBackupTextSize(text:string,limit=BACKUP_MAX_BYTES){
 assertBackupFileSize(text.length,limit);
 let bytes=0;
 for(let i=0;i<text.length;i++){
  const code=text.charCodeAt(i);
  if(code<0x80)bytes++;
  else if(code<0x800)bytes+=2;
  else if(code>=0xD800&&code<=0xDBFF&&i+1<text.length&&text.charCodeAt(i+1)>=0xDC00&&text.charCodeAt(i+1)<=0xDFFF){bytes+=4;i++;}
  else bytes+=3;
  if(bytes>limit)assertBackupFileSize(bytes,limit);
 }
 return bytes;
}
export function encodeBackupFile(value:unknown){
 const text=JSON.stringify(value);
 if(typeof text!=="string")throw Error("Invalid backup data.");
 return {text,bytes:assertBackupTextSize(text)};
}
export function serializeBackupFile(value:unknown){return encodeBackupFile(value).text;}
