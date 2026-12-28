import {Platform} from "react-native";
import * as FS from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import {getDb} from "../../db/database";
import {createWriteQueue,serializeWrite} from "../../db/write-queue";
import {readReceiptAutoSave,writeReceiptAutoSave,readReceiptDocument,type ReceiptIdentity} from "../../db/receipt-core";
import {receiptHtml,receiptLogoData} from "./receipt-html";
import {receiptDirectory,receiptEpoch,assertReceiptEpoch} from "./receipt-files";

const renderQueue=createWriteQueue();
export const loadReceiptAutoSave=(id:string)=>serializeWrite(async()=>readReceiptAutoSave(await getDb(),id));
export const saveReceiptAutoSave=(id:string,value:boolean)=>serializeWrite(async()=>writeReceiptAutoSave(await getDb(),id,value));
export function saveReceiptPdf(businessId:string,identity:ReceiptIdentity,automatic=false):Promise<string|null>{
 const expected=receiptEpoch(),key={...identity};
 return renderQueue(async()=>{
  const doc=await serializeWrite(async()=>{
   assertReceiptEpoch(expected);
   const db=await getDb();
   if(automatic&&!await readReceiptAutoSave(db,businessId))return null;
   return readReceiptDocument(db,businessId,key);
  });
  if(!doc)return null;
  let logo:string|null=null;
  if(doc.brand.logoUri?.startsWith("file://")){
   try{const info=await FS.getInfoAsync(doc.brand.logoUri);if(info.exists&&!info.isDirectory&&typeof info.size==="number"&&info.size<=1_500_000)logo=receiptLogoData(await FS.readAsStringAsync(doc.brand.logoUri,{encoding:FS.EncodingType.Base64}));}catch{/* missing logo does not prevent a receipt */}
  }
  const result=await Print.printToFileAsync({html:receiptHtml(doc,logo),width:420,height:595});
  try{
   return await serializeWrite(async()=>{
    assertReceiptEpoch(expected);
    const dir=receiptDirectory();
    await FS.makeDirectoryAsync(dir,{intermediates:true});
    const target=dir+key.source+"-"+key.id+".pdf";
    const info=await FS.getInfoAsync(result.uri);
    if(!info.exists||info.isDirectory||!info.size)throw Error("PDF generation returned an empty file.");
    const stage=target+".stage",previous=target+".previous";
    // Recover a prior interrupted replacement before changing either file.
    const current=await FS.getInfoAsync(target),old=await FS.getInfoAsync(previous);
    if(old.exists){if(!current.exists)await FS.moveAsync({from:previous,to:target});else await FS.deleteAsync(previous,{idempotent:true});}
    await FS.deleteAsync(stage,{idempotent:true});
    try{
     await FS.copyAsync({from:result.uri,to:stage});
     const staged=await FS.getInfoAsync(stage);
     if(!staged.exists||staged.isDirectory||staged.size!==info.size)throw Error("Receipt file could not be verified.");
     if((await FS.getInfoAsync(target)).exists)await FS.moveAsync({from:target,to:previous});
     try{
      await FS.moveAsync({from:stage,to:target});
      const saved=await FS.getInfoAsync(target);
      if(!saved.exists||saved.isDirectory||saved.size!==info.size)throw Error("Receipt replacement could not be verified.");
     }catch(e){
      if((await FS.getInfoAsync(previous)).exists){await FS.deleteAsync(target,{idempotent:true});await FS.moveAsync({from:previous,to:target});}
      throw e;
     }
     await FS.deleteAsync(previous,{idempotent:true}).catch(()=>{});
    }finally{await FS.deleteAsync(stage,{idempotent:true}).catch(()=>{});}
    return target;
   });
  }finally{await FS.deleteAsync(result.uri,{idempotent:true}).catch(()=>{});}
 });
}
export async function shareReceiptPdf(businessId:string,identity:ReceiptIdentity){
 if(!await Sharing.isAvailableAsync())throw Error("PDF sharing is unavailable on this device.");
 const expected=receiptEpoch();
 const uri=await saveReceiptPdf(businessId,identity);
 assertReceiptEpoch(expected);
 if(!uri)throw Error("Receipt unavailable.");
 await Sharing.shareAsync(uri,{mimeType:"application/pdf",UTI:"com.adobe.pdf"});
}

/** User-initiated Android export; automatic checkout never opens a directory picker. */
export async function exportReceiptToFolder(businessId:string,identity:ReceiptIdentity):Promise<boolean>{
 if(Platform.OS!=="android")throw Error("Folder export is available on Android. Use Share PDF on other devices.");
 const expected=receiptEpoch(),key={...identity};
 const SAF=FS.StorageAccessFramework;
 const permission=await SAF.requestDirectoryPermissionsAsync();
 if(!permission.granted)return false;
 assertReceiptEpoch(expected);
 const uri=await saveReceiptPdf(businessId,key);
 if(!uri)throw Error("Receipt unavailable.");
 return serializeWrite(async()=>{
  assertReceiptEpoch(expected);
  const data=await FS.readAsStringAsync(uri,{encoding:FS.EncodingType.Base64});
  if(!data.startsWith("JVBERi0"))throw Error("Receipt PDF is incomplete.");
  const target=await SAF.createFileAsync(permission.directoryUri,"UniPOS-"+key.source+"-"+key.id,"application/pdf");
  try{
   await SAF.writeAsStringAsync(target,data,{encoding:FS.EncodingType.Base64});
  }catch(e){
   await SAF.deleteAsync(target,{idempotent:true}).catch(()=>{});
   throw e;
  }
  return true;
 });
}
