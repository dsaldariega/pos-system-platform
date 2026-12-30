import {validateField,type FieldRule} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import {BusinessFeaturePicker} from "./business-feature-picker";
import {defaultBusinessFeatures,type BusinessFeatures} from "../../templates/business-features";
import {updateBusinessFeatures} from "../../db/business-repository";
import {UniPOSBrand} from "@/components/unipos-brand";
import {CheckoutFeedbackSettings} from "./checkout-feedback-settings";
import {ReceiptSettings} from "./receipt-settings";
import {getOperationalTemplate} from "../../templates/registry";
import {DialogBackdrop} from "@/components/ui";
import {APP_VERSION,RELEASE_STATUS,RELEASE_NOTES} from "../../platform/release";
import {resetBusiness} from "@/db/reset-repository";
import React,{useEffect,useRef,useState} from "react";
import {Modal,ScrollView,Text,View,Image} from "react-native";
import * as FS from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as Picker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import {Button,Input,FilterDropdown,InlineNotice,LoadingNotice} from "@/components/ui";
import {useTheme} from "@/context/theme";
import type {BusinessProfile} from "@/business/types";
import {updateBusinessProfile} from "@/db/business-repository";
import {exportBackup,restoreBackup} from "@/db/backup-repository";
import {validateBackup,type Backup} from "@/db/backup-format";
import {readBackupFile,writeBackupFile} from "@/db/backup-file";
export function SettingsModal({visible,profile,canRestore,onClose,onProfileSaved,onRestored,features,canCustomize=false}:{visible:boolean;profile:BusinessProfile;canRestore:boolean;features?:BusinessFeatures;canCustomize?:boolean;onClose:()=>void;onProfileSaved:()=>Promise<void>;onRestored:()=>void}){
 const {colors:C}=useTheme();
 const [name,setName]=useState(profile.name),[address,setAddress]=useState(profile.address??""),[contact,setContact]=useState(profile.contact??""),[logo,setLogo]=useState(profile.logoUri);
 const [submitted,setSubmitted]=useState(false);
 const nameRule:FieldRule={kind:"text",label:"Business name",required:true};
 const [backup,setBackup]=useState<Backup|null>(null),[confirm,setConfirm]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const [messageTone,setMessageTone]=useState<"info"|"error"|"success"|"warning">("info");
 const [resetOpen,setResetOpen]=useState(false),[resetConfirm,setResetConfirm]=useState("");
 const [allowMissingImages,setAllowMissingImages]=useState(false);
 const [featureDraft,setFeatureDraft]=useState<BusinessFeatures>(features??defaultBusinessFeatures(profile.templateId));
 const [section,setSection]=useState("Business");
 const [showChanges,setShowChanges]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{if(visible){setSubmitted(false);setSection("Business");setName(profile.name);setAddress(profile.address??"");setContact(profile.contact??"");setLogo(profile.logoUri);setBackup(null);setConfirm("");setMessage("");setResetOpen(false);setResetConfirm("");setAllowMissingImages(false);setShowChanges(false);setFeatureDraft(features??defaultBusinessFeatures(profile.templateId));}},[visible,profile.id,features]);
 async function run(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setMessage("");setMessageTone("success");try{await fn();}catch(e){setMessageTone("error");setMessage(e instanceof Error?e.message:String(e));}finally{lock.current=false;setBusy(false);}}
 const close=()=>{if(!lock.current)onClose();};
 async function saveFile(b:Backup,recovery=false){
  const base=FS.documentDirectory;if(!base)throw Error("Local storage unavailable.");
  const uri=base+"unipos-"+(recovery?"recovery-":"backup-")+Date.now()+".json";
  return writeBackupFile(uri,b);
 }
 async function chooseLogo(){
  if(!(await ImagePicker.requestMediaLibraryPermissionsAsync()).granted)throw Error("Photo permission required.");
  const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:["images"],quality:0.75});if(result.canceled)return;
  if(!FS.documentDirectory)throw Error("Local storage unavailable.");
  const uri=FS.documentDirectory+"business-logo-"+Date.now()+".jpg";await FS.copyAsync({from:result.assets[0].uri,to:uri});setLogo(uri);
 }
 async function pick(){
  setBackup(null);setConfirm("");
  const result=await Picker.getDocumentAsync({type:"application/json",copyToCacheDirectory:true});if(result.canceled)return;
  const b=validateBackup(await readBackupFile(result.assets[0].uri,result.assets[0].size));if(b.tables.business_profiles[0].id!==profile.id)throw Error("Backup belongs to another business.");
  setBackup(b);
 }
 async function restore(){
  if(!backup||confirm!=="RESTORE"||!canRestore)throw Error("Clear the current order before restoring.");
  const current=await exportBackup();
  if(current.omittedImages?.length&&!allowMissingImages)throw Error("Current recovery backup has unreadable images. Allow unavailable images to be omitted before restoring.");
  const recovery=await saveFile(current,true);
  await restoreBackup(backup,profile.id);
  setBackup(null);setConfirm("");setMessage("Restored. Recovery copy: "+recovery);onRestored();
 }
 return <Modal visible={visible} transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",backgroundColor:"#0009",padding:16}}><DialogBackdrop onClose={close}/>
 <View style={{width:"100%",maxWidth:760,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal,padding:12,gap:8}}>
 <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}><Text accessibilityRole="header" style={{flex:1,fontSize:UI_TYPE.heading,fontWeight:"800",color:C.text}}>Settings</Text><Button compact secondary label="Close" disabled={busy} onPress={close}/></View>
 <View style={{flexDirection:"row",alignItems:"center",gap:8}}><FilterDropdown label="Section" value={section} disabled={busy} options={["Business",...(canCustomize?["Features"]:[]),"Checkout","Backup","About"].map(v=>({label:v,value:v}))} onSelect={v=>{setSection(v);setMessage("");}}/><Text style={{fontSize:UI_TYPE.body,flex:1,color:C.muted}}>{getOperationalTemplate(profile.templateId).name}</Text></View>
 <ScrollView key={section} style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:4,gap:12}}>
 {section==="Business"?<>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Business template: {getOperationalTemplate(profile.templateId).name} (starting preset)</Text>
 <Input rule={nameRule} submitted={submitted} value={name} editable={!busy} onChangeText={setName}/>
 <Input rule={{kind:"text",label:"Address (optional)"}} value={address} editable={!busy} onChangeText={setAddress}/>
 <Input rule={{kind:"text",label:"Contact (optional)"}} value={contact} editable={!busy} onChangeText={setContact}/>
 <View style={{flexDirection:"row",alignItems:"center",gap:8}}>{logo?<Image source={{uri:logo}} style={{width:48,height:48}} resizeMode="contain"/>:null}<Button label="Choose logo" secondary disabled={busy} onPress={()=>void run(chooseLogo)}/><Button label="Remove logo" secondary disabled={busy||!logo} onPress={()=>setLogo(null)}/></View>
 <Button label="Save business details" disabled={busy} onPress={()=>{setSubmitted(true);if(validateField(name,nameRule))return;void run(async()=>{await updateBusinessProfile(profile.id,{name,address:address.trim()||null,contact:contact.trim()||null,logoUri:logo});await onProfileSaved();setMessage("Business details saved.");});}}/>
 </>:null}
 {visible&&canCustomize&&section==="Features"?<><BusinessFeaturePicker templateId={profile.templateId} value={featureDraft} disabled={busy||!canRestore} onChange={setFeatureDraft}/><Button label="Save business features" disabled={busy||!canRestore||JSON.stringify(featureDraft)===JSON.stringify(features??defaultBusinessFeatures(profile.templateId))} onPress={()=>void run(async()=>{await updateBusinessFeatures(profile.id,featureDraft);await onProfileSaved();setMessage("Business features saved.");})}/><View style={{height:1,backgroundColor:C.border}}/></>:null}
 {visible&&section==="Checkout"?<><CheckoutFeedbackSettings key={profile.id} businessId={profile.id} disabled={busy}/>{canCustomize?<ReceiptSettings key={"receipt:"+profile.id} businessId={profile.id} disabled={busy}/>:null}</>:null}
 {section==="Backup"?<><Text style={{fontSize:17,fontWeight:"800",color:C.text}}>Local & cloud file backup</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Export a complete JSON backup with products, sales, activity, settings and images. Save it locally or choose a cloud storage app from your device's share sheet. Direct cloud synchronization is not connected.</Text>
 <Button label="Export / share backup" disabled={busy} onPress={()=>void run(async()=>{const b=await exportBackup();const uri=await saveFile(b);if(await Sharing.isAvailableAsync())await Sharing.shareAsync(uri,{mimeType:"application/json"});if(b.omittedImages?.length)setMessageTone("warning");setMessage("Backup saved: "+uri+(b.omittedImages?.length?" · "+b.omittedImages.length+" unreadable image reference(s) omitted; business records retained.":""));})}/>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>If old photos are inaccessible, backups retain business records and report omitted images.</Text>
 <Button label={allowMissingImages?"✓ Allow unavailable images to be omitted":"Allow unavailable images to be omitted"} secondary disabled={busy} onPress={()=>setAllowMissingImages(v=>!v)}/>
 <Button label="Select backup to restore" secondary disabled={busy||!canRestore} onPress={()=>void run(pick)}/>
 {!canRestore?<Text style={{fontSize:UI_TYPE.body,color:C.warning}}>Clear the current order before restoring.</Text>:null}
 {backup?<View style={{padding:12,gap:8,borderWidth:1,borderColor:C.warning,borderRadius:C.radiusCard}}>
 <Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{String(backup.tables.business_profiles[0].name)} · {backup.createdAt}</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{(backup.universal?.universal_products.length??backup.tables.products.length)} products · {backup.tables.sales.length+(backup.universal?.universal_sales.length??0)} sales · {backup.tables.audit_logs.length+(backup.universal?.stock_movements.length??0)+(backup.catalogActivity?.length??0)} activity records</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.warning}}>This replaces the current business records. A local recovery copy is created first. Type RESTORE to confirm.</Text>
 <Input rule={{kind:"confirmation",label:"Confirmation",expected:"RESTORE"}} value={confirm} editable={!busy} onChangeText={setConfirm} placeholder="RESTORE"/>
 <Button label="Restore backup" disabled={busy||!canRestore||confirm!=="RESTORE"} onPress={()=>void run(restore)}/>
 <Button label="Cancel restore" secondary disabled={busy} onPress={()=>setBackup(null)}/>
 </View>:null}
 <View style={{height:1,backgroundColor:C.border}}/><Text style={{fontSize:UI_TYPE.body,color:C.red,fontWeight:"800"}}>Reset POS</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Delete this business and all its operational records, then return to setup. A recovery backup is required first. Export a copy outside the app before resetting.</Text><Button label="Reset POS…" secondary disabled={busy||!canRestore} onPress={()=>setResetOpen(true)}/>{resetOpen?<View style={{gap:8,borderWidth:1,borderColor:C.red,borderRadius:C.radiusCard,padding:12}}><Text style={{fontSize:UI_TYPE.body,color:C.red}}>Type RESET POS to permanently remove the current business.</Text><Input rule={{kind:"confirmation",label:"Confirmation",expected:"RESET POS"}} value={resetConfirm} editable={!busy} onChangeText={setResetConfirm} placeholder="RESET POS"/><Button label="Delete business and reset" disabled={busy||!canRestore||resetConfirm!=="RESET POS"} onPress={()=>void run(async()=>{await resetBusiness(profile.id,resetConfirm,allowMissingImages);onRestored();})}/><Button label="Cancel reset" secondary disabled={busy} onPress={()=>setResetOpen(false)}/></View>:null}
 </>:null}
 {section==="About"?<><Text style={{fontSize:17,fontWeight:"800",color:C.text}}>About UniPOS</Text><UniPOSBrand compact tagline surface="panel"/><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Version {APP_VERSION} · {RELEASE_STATUS}</Text><Button secondary label={showChanges?"Hide changelog":"What’s new / Changelog"} onPress={()=>setShowChanges(v=>!v)}/>{showChanges?<View style={{gap:8,padding:12,borderWidth:1,borderColor:C.border,borderRadius:C.radiusCard}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Version {APP_VERSION}</Text>{RELEASE_NOTES.map(note=><Text key={note} style={{color:C.text,fontSize:UI_TYPE.body}}>• {note}</Text>)}</View>:null}
 </>:null}
 </ScrollView>{message?<InlineNotice tone={messageTone} message={message}/>:null}{busy?<LoadingNotice label="Working…"/>:null}</View></View></Modal>;
}
