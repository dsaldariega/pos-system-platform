import React,{useEffect,useRef,useState} from "react";
import {ScrollView,Text,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import * as FS from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as Picker from "expo-document-picker";
import type {BusinessDefinition} from "../business/types";
import {Button,Input,InlineNotice,LoadingNotice} from "../components/ui";
import {UniPOSBrand} from "../components/unipos-brand";
import {useTheme} from "../context/theme";
import {UI_TYPE} from "../theme/ui-metrics";
import {inspectHistoricalPending,resolveHistoricalCheckout,type HistoricalPending} from "../db/historical-recovery-repository";
import {exportBackup,restoreBackup} from "../db/backup-repository";
import {readBackupFile,writeBackupFile} from "../db/backup-file";
import {validateBackup,type Backup} from "../db/backup-format";
import {formatMoney} from "../utils/currency";

/** No catalog, cart, new checkout or inventory controls exist in this screen. */
export function MigrationRecoveryScreen({business,reason,onRetry}:{business:BusinessDefinition;reason:string;onRetry:()=>void}){
 const {colors:C}=useTheme(),id=business.profile.id;
 const [pending,setPending]=useState<HistoricalPending>(null),[loaded,setLoaded]=useState(false);
 const [error,setError]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const [confirm,setConfirm]=useState(""),[backup,setBackup]=useState<Backup|null>(null);
 const lock=useRef(false);
 useEffect(()=>{let active=true;inspectHistoricalPending(id).then(p=>{if(active){setPending(p);setLoaded(true);}}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[id]);
 async function run(fn:()=>Promise<void>){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");setMessage("");
  try{await fn();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{lock.current=false;setBusy(false);}
 }
 async function saveCurrent(){
  if(!FS.documentDirectory)throw Error("Local storage unavailable.");
  const current=await exportBackup();
  const uri=await writeBackupFile(FS.documentDirectory+"unipos-before-migration-"+Date.now()+".json",current);
  return {uri,current};
 }
 async function recover(action:"recover"|"cancel"){
  if(!pending)return;
  const expected=action==="cancel"?"CANCEL CHECKOUT":"RECOVER CHECKOUT";
  if(confirm!==expected)throw Error("Type "+expected+" exactly.");
  const invoice=await resolveHistoricalCheckout(id,pending.pending.requestId,action);
  setPending(null);setConfirm("");setMessage(invoice?"Saved receipt "+invoice+". No duplicate sale was created for an already saved checkout.":"Unconfirmed checkout canceled. No sale was posted.");
 }
 async function pick(){
  setBackup(null);setConfirm("");
  const result=await Picker.getDocumentAsync({type:"application/json",copyToCacheDirectory:true});
  if(result.canceled)return;
  const b=validateBackup(await readBackupFile(result.assets[0].uri,result.assets[0].size));
  if(b.tables.business_profiles[0].id!==id||b.tables.business_profiles[0].template_id!==business.profile.templateId||b.operationalEngine==="universal")throw Error("Select an original-format backup belonging to this business.");
  setBackup(b);
 }
 return <SafeAreaView style={{flex:1,backgroundColor:C.bg}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{flexGrow:1,padding:20,justifyContent:"center",alignItems:"center"}}>
 <View style={{width:"100%",maxWidth:850,gap:12,padding:20,backgroundColor:C.white,borderRadius:C.radiusModal}}>
 <UniPOSBrand centered/><Text accessibilityRole="header" style={{fontSize:UI_TYPE.heading,fontWeight:"900",color:C.text}}>Business data recovery</Text>
 <Text style={{fontSize:UI_TYPE.emphasis,fontWeight:"700",color:C.text}}>{business.profile.name}</Text>
 <InlineNotice tone="warning" message="UniPOS could not complete the data upgrade. Your original business records remain on this device. New sales and inventory changes are unavailable until recovery succeeds."/>
 <Text selectable style={{fontSize:UI_TYPE.body,color:C.text}}>{reason}</Text>
 {!loaded&&!error?<LoadingNotice label="Checking for an unfinished checkout…"/>:null}
 {pending?<View style={{gap:8,padding:12,borderWidth:1,borderColor:C.border,borderRadius:C.radiusCard}}>
 <Text style={{fontSize:UI_TYPE.emphasis,fontWeight:"800",color:C.text}}>Unfinished checkout</Text>
 {pending.pending.lines.map((line,i)=><Text key={i} style={{fontSize:UI_TYPE.body,color:C.text}}>{line.product.name} · {line.quantityKg} kg · {formatMoney(line.lineTotal)}</Text>)}
 <Text style={{fontSize:UI_TYPE.body,color:C.text}}>Cash recorded: {formatMoney(pending.pending.tender)}</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{pending.invoice?"Receipt "+pending.invoice+" is already saved. Acknowledge it without posting a second sale.":"Recover this exact order only if payment was received. If payment was not received or has been returned, you may cancel the unsaved request."}</Text>
 <Input inputKind="confirmation" label="Confirmation" value={confirm} onChangeText={setConfirm} editable={!busy} hint={pending.invoice?"Type RECOVER CHECKOUT":"Type RECOVER CHECKOUT or CANCEL CHECKOUT"}/>
 <Button label={pending.invoice?"Acknowledge saved receipt":"Recover original checkout"} disabled={busy||confirm!=="RECOVER CHECKOUT"} onPress={()=>void run(()=>recover("recover"))}/>
 {!pending.invoice?<Button secondary label="Cancel unsaved checkout" disabled={busy||confirm!=="CANCEL CHECKOUT"} onPress={()=>void run(()=>recover("cancel"))}/>:null}</View>:null}
 {loaded&&!pending?<><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Retry the upgrade, or export a backup for safekeeping. If the original data has unsupported precision or another integrity issue, keep the original database and seek recovery assistance; do not uninstall the app.</Text>
 <Button secondary label="Export recovery backup" disabled={busy} onPress={()=>void run(async()=>{const {uri,current}=await saveCurrent();setMessage("Recovery backup saved: "+uri+(current.omittedImages?.length?" (some unavailable images were omitted).":""));if(await Sharing.isAvailableAsync())await Sharing.shareAsync(uri,{mimeType:"application/json"});})}/>
 <Button secondary label="Select original backup to restore" disabled={busy} onPress={()=>void run(pick)}/>
 {backup?<View style={{gap:8}}><InlineNotice tone="warning" message="Restoring replaces the current records. A verified recovery file of the current business is saved first. Only use a backup you intend to restore."/>
 <Text style={{fontSize:UI_TYPE.body,color:C.text}}>{String(backup.tables.business_profiles[0].name)} · {backup.createdAt}</Text>
 <Input rule={{kind:"confirmation",label:"Restore confirmation",expected:"RESTORE"}} value={confirm} onChangeText={setConfirm} editable={!busy}/>
 <Button label="Restore selected backup" disabled={busy||confirm!=="RESTORE"} onPress={()=>void run(async()=>{const saved=await saveCurrent();if(saved.current.omittedImages?.length)throw Error("Recovery copy has unavailable images. Restore blocked; preserve the original data.");await restoreBackup(backup,id);setBackup(null);setConfirm("");setMessage("Backup restored. Retry the data upgrade.");})}/>
 <Button secondary label="Cancel restore" disabled={busy} onPress={()=>{setBackup(null);setConfirm("");}}/></View>:null}</>:null}
 {error?<InlineNotice tone="error" message={error}/>:null}{message?<InlineNotice tone="success" message={message}/>:null}
 <Button label="Retry data upgrade" disabled={busy} onPress={onRetry}/>
 </View></ScrollView></SafeAreaView>;
}
