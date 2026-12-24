import {DialogBackdrop} from "@/components/ui";
import {ThemePicker} from "./theme-picker";
import React,{useEffect,useState,useRef} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,Input} from "@/components/ui";
import {useTheme,themeForAppearance} from "@/context/theme";
import {CUSTOM_DEFAULTS,validateAppearance} from "@/theme/custom";
import type {AppearanceConfiguration,CustomColors,HexColor} from "@/theme/types";
export function AppearanceModal({visible,onClose,onSave}:{visible:boolean;onClose:()=>void;onSave:(a:AppearanceConfiguration)=>Promise<void>}){
 const {appearance,colors:C,mode}=useTheme();
 const [draft,setDraft]=useState(appearance);
 const [editing,setEditing]=useState<"light"|"dark">("light");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{if(visible){setDraft(appearance);setError("");setEditing(mode);}},[visible]);
 const custom={...CUSTOM_DEFAULTS[editing],...draft.customColors?.[editing]};
 let preview=C;
 try{preview=themeForAppearance(editing,draft);}catch{/* retain valid preview while typing */}
 function color(key:keyof CustomColors,value:string){
  setDraft(a=>({...a,preset:"custom",customColors:{...a.customColors,[editing]:{...custom,[key]:value as HexColor}}}));
 }
 async function save(){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");
  try{validateAppearance(draft);await onSave(draft);onClose();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{lock.current=false;setBusy(false);}
 }
 const close=()=>{if(!lock.current)onClose();};
 return <Modal visible={visible} transparent animationType="fade" onRequestClose={close}><View style={{flex:1,backgroundColor:"#0009",justifyContent:"center",padding:16}}><DialogBackdrop onClose={close}/>
 <ScrollView keyboardShouldPersistTaps="handled" style={{width:"100%",maxWidth:720,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal}} contentContainerStyle={{padding:16,gap:12}}>
 <Text style={{fontSize:20,fontWeight:"900",color:C.text}}>Business appearance</Text>
 <Text style={{color:C.muted}}>Choose a preset or customize colors separately for light and dark mode.</Text>
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>{(["light","dark","system"] as const).map(v=><Button key={v} label={v} compact secondary={draft.mode!==v} onPress={()=>{setDraft(a=>({...a,mode:v}));if(v!=="system")setEditing(v);}}/>)}</View>
 <ThemePicker value={draft.preset} allowCustom disabled={busy} onChange={preset=>setDraft(a=>({...a,preset}))}/>
 {draft.preset==="custom"?<><View style={{flexDirection:"row",gap:6}}>{(["light","dark"] as const).map(v=><Button key={v} label={"Edit "+v} compact secondary={editing!==v} onPress={()=>setEditing(v)}/>)}</View>
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{(["primary","accent","background","surface","border","text","mutedText"] as const).map(key=><View key={key} style={{width:"48%",flexGrow:1,gap:4}}><Text style={{color:C.text}}>{key}</Text><Input value={custom[key]??""} onChangeText={v=>color(key,v)}/></View>)}</View>
 <Button label="Reset custom colors" secondary onPress={()=>setDraft(a=>({...a,customColors:undefined}))}/></>:null}
 <View style={{backgroundColor:preview.bg,borderColor:preview.border,borderWidth:1,borderRadius:C.radiusCard,padding:12,gap:8}}>
 <View style={{backgroundColor:preview.sidebar,padding:10,borderRadius:C.radiusControl}}><Text style={{color:"#FFFFFF",fontWeight:"800"}}>POS preview</Text></View>
 <View style={{backgroundColor:preview.white,borderColor:preview.border,borderWidth:1,padding:10,borderRadius:C.radiusControl}}><Text style={{color:preview.text}}>Product name</Text><Text style={{color:preview.muted}}>Stock available</Text><Text style={{color:preview.green,fontWeight:"800"}}>₱125.00</Text></View>
 <View style={{backgroundColor:preview.primaryButton,padding:10,borderRadius:C.radiusControl}}><Text style={{color:"#FFFFFF",textAlign:"center"}}>Checkout</Text></View></View>
 {error?<Text accessibilityRole="alert" style={{color:C.red}}>{error}</Text>:null}
 <View style={{flexDirection:"row",gap:8}}><View style={{flex:1}}><Button label="Cancel" secondary disabled={busy} onPress={close}/></View><View style={{flex:1}}><Button label={busy?"Saving…":"Save appearance"} disabled={busy} onPress={()=>void save()}/></View></View>
 </ScrollView></View></Modal>;
}
