import {UI_TYPE} from "../../theme/ui-metrics";
import React,{useRef,useState} from "react";
import {View,Text,Platform} from "react-native";
import {Button,InlineNotice} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {ReceiptIdentity} from "../../db/receipt-core";
import {saveReceiptPdf,shareReceiptPdf,exportReceiptToFolder} from "./receipt-service";

export type AutoReceiptStatus="checking"|"saved"|"manual"|"failed";
export function ReceiptActions({businessId,identity,autoStatus,disabled=false}:{businessId:string;identity:ReceiptIdentity;autoStatus?:AutoReceiptStatus;disabled?:boolean}){
 const {colors:C}=useTheme(),lock=useRef(false);
 const [busy,setBusy]=useState<"save"|"share"|"export"|null>(null),[notice,setNotice]=useState<{message:string;error:boolean}|null>(null);
 async function run(action:"save"|"share"|"export"){
  if(lock.current||disabled)return;lock.current=true;setBusy(action);setNotice(null);
  try{
   if(action==="export"){
    const exported=await exportReceiptToFolder(businessId,identity);
    if(exported)setNotice({message:"PDF exported to the selected folder. The private UniPOS copy is retained.",error:false});
   }else{
    if(action==="share")await shareReceiptPdf(businessId,identity);else await saveReceiptPdf(businessId,identity);
    setNotice({message:"PDF saved in private UniPOS storage. Use Export to folder or Share PDF to keep a separate copy.",error:false});
   }
  }
  catch(e){setNotice({message:"Sale remains saved. Receipt unavailable: "+(e instanceof Error?e.message:String(e)),error:true});}
  finally{lock.current=false;setBusy(null);}
 }
 return <View style={{gap:6}}>
  <View style={{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:8}}>
   <Text style={{color:C.muted,flexGrow:1,fontSize:UI_TYPE.caption}}>{autoStatus==="checking"?"Preparing receipt…":autoStatus==="saved"?"PDF saved locally":autoStatus==="failed"?"Automatic receipt unavailable. Retry below.":"PDF transaction receipt"}</Text>
   <Button compact secondary busy={busy==="save"} disabled={disabled||busy!==null} label="Save in UniPOS" onPress={()=>void run("save")}/>
   <Button compact secondary busy={busy==="share"} disabled={disabled||busy!==null} label="Share PDF" onPress={()=>void run("share")}/>
   {Platform.OS==="android"?<Button compact secondary busy={busy==="export"} disabled={disabled||busy!==null} label="Export to folder" onPress={()=>void run("export")}/>:null}
  </View>
  {notice?<InlineNotice tone={notice.error?"warning":"success"} message={notice.message}/>:null}
 </View>;
}
