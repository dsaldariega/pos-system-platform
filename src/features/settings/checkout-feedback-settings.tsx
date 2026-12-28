import {UI_TYPE} from "../../theme/ui-metrics";
import React,{useEffect,useRef,useState} from "react";
import {Switch,Text,View} from "react-native";
import {Button} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {DEFAULT_CHECKOUT_FEEDBACK,type CheckoutFeedback} from "../../db/checkout-feedback-core";
import {loadCheckoutFeedback,saveCheckoutFeedback} from "../../db/checkout-feedback-repository";
import {previewCheckoutFeedback} from "../pos/checkout-feedback";
export function CheckoutFeedbackSettings({businessId,disabled=false}:{businessId:string;disabled?:boolean}){
 const {colors:C}=useTheme();
 const [value,setValue]=useState<CheckoutFeedback>({...DEFAULT_CHECKOUT_FEEDBACK}),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[attempt,setAttempt]=useState(0),[failed,setFailed]=useState(false);
 const lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;let active=true;setLoading(true);setFailed(false);setMessage("");loadCheckoutFeedback(businessId).then(v=>{if(active)setValue(v);}).catch(()=>{if(active){setFailed(true);setMessage("Could not load feedback preferences.");}}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;alive.current=false;};},[businessId,attempt]);
 async function change(key:keyof CheckoutFeedback,enabled:boolean){
  if(disabled||loading||failed||lock.current)return;
  lock.current=true;setBusy(true);setMessage("");
  try{const next={...value,[key]:enabled};await saveCheckoutFeedback(businessId,next);if(alive.current)setValue(next);}
  catch{if(alive.current)setMessage("Could not save feedback preferences. Try again.");}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 async function test(){
  if(disabled||loading||failed||lock.current||(!value.sound&&!value.vibration))return;
  lock.current=true;setBusy(true);
  try{const result=await previewCheckoutFeedback(value);if(alive.current)setMessage(result.sound&&result.vibration?"Preview requested. Device volume and vibration settings still apply.":"A feedback channel is unavailable on this device.");}
  catch{if(alive.current)setMessage("Feedback unavailable on this device.");}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 return <View style={{gap:10}}>
  <Text style={{fontSize:17,fontWeight:"800",color:C.text}}>Checkout feedback</Text>
  <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Optional confirmation after a sale is saved. These preferences are local to this business on this device.</Text>
  {(["sound","vibration"] as const).map(key=><View key={key} style={{flexDirection:"row",alignItems:"center",minHeight:54,gap:12,padding:10,borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl,backgroundColor:C.surfaceAlt}}><View style={{flex:1,gap:3}}><Text style={{fontSize:UI_TYPE.body,fontWeight:"800",color:C.text}}>{key==="sound"?"Success sound":"Vibration"}</Text><Text style={{fontSize:UI_TYPE.caption,color:C.muted}}>{key==="sound"?"Short confirmation chime":"Brief device vibration"}</Text></View><Switch accessibilityLabel={key==="sound"?"Success sound":"Checkout vibration"} value={value[key]} disabled={disabled||loading||busy||failed} onValueChange={v=>void change(key,v)} trackColor={{false:C.border,true:C.greenMid}}/></View>)}
  <Button secondary label="Test enabled feedback" disabled={disabled||loading||busy||failed||(!value.sound&&!value.vibration)} onPress={()=>void test()}/>
  {loading?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Loading preferences…</Text>:null}
  {message?<Text accessibilityLiveRegion="polite" style={{color:C.text,fontSize:UI_TYPE.caption}}>{message}</Text>:null}
  {failed?<Button compact secondary label="Retry loading preferences" disabled={disabled||busy} onPress={()=>setAttempt(n=>n+1)}/>:null}
 </View>;
}
