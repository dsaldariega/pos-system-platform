import React,{useRef,useState} from "react";
import {View,Text} from "react-native";
import {Button,InlineNotice} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {ReceiptIdentity} from "../../db/receipt-core";
import {saveReceiptPdf,shareReceiptPdf} from "./receipt-service";

export type AutoReceiptStatus="checking"|"saved"|"manual"|"failed";
export function ReceiptActions({businessId,identity,autoStatus,disabled=false}:{businessId:string;identity:ReceiptIdentity;autoStatus?:AutoReceiptStatus;disabled?:boolean}){
 const {colors:C}=useTheme(),lock=useRef(false);
 const [busy,setBusy]=useState<"save"|"share"|null>(null),[notice,setNotice]=useState<{message:string;error:boolean}|null>(null);
 async function run(action:"save"|"share"){
  if(lock.current||disabled)return;lock.current=true;setBusy(action);setNotice(null);
  try{if(action==="share")await shareReceiptPdf(businessId,identity);else await saveReceiptPdf(businessId,identity);setNotice({message:"PDF saved in UniPOS. Share / export to keep a separate copy.",error:false});}
  catch(e){setNotice({message:"Sale remains saved. Receipt unavailable: "+(e instanceof Error?e.message:String(e)),error:true});}
  finally{lock.current=false;setBusy(null);}
 }
 return <View style={{gap:6}}>
  <View style={{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:8}}>
   <Text style={{color:C.muted,flexGrow:1,fontSize:13}}>{autoStatus==="checking"?"Preparing receipt…":autoStatus==="saved"?"PDF saved locally":autoStatus==="failed"?"Automatic receipt unavailable. Retry below.":"PDF transaction receipt"}</Text>
   <Button compact secondary busy={busy==="save"} disabled={disabled||busy!==null} label="Save PDF" onPress={()=>void run("save")}/>
   <Button compact secondary busy={busy==="share"} disabled={disabled||busy!==null} label="Share / export PDF" onPress={()=>void run("share")}/>
  </View>
  {notice?<InlineNotice tone={notice.error?"warning":"success"} message={notice.message}/>:null}
 </View>;
}
