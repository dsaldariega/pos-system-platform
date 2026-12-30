import {UI_TYPE} from "../../theme/ui-metrics";
import {DialogBackdrop} from "@/components/ui";
import {ThemePicker} from "./theme-picker";
import {AppearanceModeSelector} from "./appearance-mode-selector";
import React,{useEffect,useState,useRef} from "react";
import {Modal,ScrollView,Text,View,useColorScheme} from "react-native";
import {Button,Input,InlineNotice} from "@/components/ui";
import {useTheme,themeForAppearance} from "@/context/theme";
import {CUSTOM_DEFAULTS,validateAppearance} from "@/theme/custom";
import type {AppearanceConfiguration,CustomColors,HexColor} from "@/theme/types";
export function AppearanceModal({visible,onClose,onSave}:{visible:boolean;onClose:()=>void;onSave:(a:AppearanceConfiguration)=>Promise<void>}){
 const {appearance,colors:C,mode}=useTheme();
 const system=useColorScheme();
 const [draft,setDraft]=useState(appearance);
 const [editing,setEditing]=useState<"light"|"dark">("light");
 const [error,setError]=useState(""),[submitted,setSubmitted]=useState(false);
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{if(visible){setSubmitted(false);setDraft(appearance);setError("");setEditing(mode);}},[visible]);
 const custom={...CUSTOM_DEFAULTS[editing],...draft.customColors?.[editing]};
 const previewMode=draft.preset==="custom"?editing:draft.mode==="system"?(system==="dark"?"dark":"light"):draft.mode;
 let preview=C;
 try{preview=themeForAppearance(previewMode,draft);}catch{/* retain valid preview while typing */}
 function color(key:keyof CustomColors,value:string){
  setDraft(a=>({...a,preset:"custom",customColors:{...a.customColors,[editing]:{...custom,[key]:value as HexColor}}}));
 }
 async function save(){setSubmitted(true);
  if(lock.current)return;lock.current=true;setBusy(true);setError("");
  try{validateAppearance(draft);await onSave(draft);onClose();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{lock.current=false;setBusy(false);}
 }
 const close=()=>{if(!lock.current)onClose();};
 return <Modal visible={visible} transparent animationType="fade" onRequestClose={close}><View style={{flex:1,backgroundColor:"#0009",justifyContent:"center",padding:16}}><DialogBackdrop onClose={close}/>
 <ScrollView keyboardShouldPersistTaps="handled" style={{width:"100%",maxWidth:720,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal}} contentContainerStyle={{padding:16,gap:12}}>
 <Text style={{fontSize:UI_TYPE.heading,fontWeight:"900",color:C.text}}>Business appearance</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Choose a preset or customize colors separately for light and dark mode.</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Appearance mode</Text>
 <AppearanceModeSelector value={draft.mode} disabled={busy} onChange={v=>{setDraft(a=>({...a,mode:v}));setEditing(v==="system"?(system==="dark"?"dark":"light"):v);}}/>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{draft.mode==="system"?"Follow the appearance settings of this device.":"Use "+draft.mode+" appearance regardless of device settings."}</Text>
 <ThemePicker value={draft.preset} allowCustom disabled={busy} onChange={preset=>setDraft(a=>({...a,preset}))}/>
 {draft.preset==="custom"?<><View style={{flexDirection:"row",gap:6}}>{(["light","dark"] as const).map(v=><Button key={v} label={v==="light"?"Edit light colors":"Edit dark colors"} compact disabled={busy} secondary={editing!==v} onPress={()=>setEditing(v)}/>)}</View>
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{(["primary","accent","background","surface","border","text","mutedText"] as const).map(key=><View key={key} style={{width:"48%",flexGrow:1,gap:4}}><Input rule={{kind:"hex",label:key==="mutedText"?"Muted text":key[0].toUpperCase()+key.slice(1),required:true}} submitted={submitted} value={custom[key]??""} editable={!busy} autoCapitalize="none" autoCorrect={false} accessibilityLabel={editing+" "+key+" color"} onChangeText={v=>color(key,v)}/></View>)}</View>
 <Button label="Reset custom colors" secondary disabled={busy} onPress={()=>setDraft(a=>({...a,customColors:undefined}))}/></>:null}
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Preview: {previewMode==="dark"?"Dark":"Light"} appearance</Text>
 <View style={{backgroundColor:preview.bg,borderColor:preview.border,borderWidth:1,borderRadius:C.radiusCard,padding:12,gap:8}}>
 <View style={{backgroundColor:preview.sidebar,padding:10,borderRadius:C.radiusControl}}><Text style={{fontSize:UI_TYPE.body,color:"#FFFFFF",fontWeight:"800"}}>POS preview</Text></View>
 <View style={{backgroundColor:preview.white,borderColor:preview.border,borderWidth:1,padding:10,borderRadius:C.radiusControl}}><Text style={{fontSize:UI_TYPE.body,color:preview.text}}>Product name</Text><Text style={{fontSize:UI_TYPE.body,color:preview.muted}}>Stock available</Text><Text style={{fontSize:UI_TYPE.body,color:preview.green,fontWeight:"800"}}>₱125.00</Text></View>
 <View style={{backgroundColor:preview.primaryButton,padding:10,borderRadius:C.radiusControl}}><Text style={{fontSize:UI_TYPE.body,color:"#FFFFFF",textAlign:"center"}}>Checkout</Text></View></View>
 {error?<InlineNotice tone="error" message={error}/>:null}
 <View style={{flexDirection:"row",gap:8}}><View style={{flex:1}}><Button label="Cancel" secondary disabled={busy} onPress={close}/></View><View style={{flex:1}}><Button label={busy?"Saving…":"Save appearance"} busy={busy} disabled={busy} onPress={()=>void save()}/></View></View>
 </ScrollView></View></Modal>;
}
