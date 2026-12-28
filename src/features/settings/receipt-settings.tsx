import React,{useEffect,useRef,useState} from "react";
import {Switch,Text,View} from "react-native";
import {Button,InlineNotice,LoadingNotice} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {loadReceiptAutoSave,saveReceiptAutoSave} from "../receipts/receipt-service";
export function ReceiptSettings({businessId,disabled=false}:{businessId:string;disabled?:boolean}){
 const {colors:C}=useTheme(),lock=useRef(false),[value,setValue]=useState<boolean|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setError("");setValue(null);loadReceiptAutoSave(businessId).then(v=>{if(active)setValue(v);}).catch(()=>{if(active)setError("Could not load receipt preferences.");});return()=>{active=false;};},[businessId,attempt]);
 async function change(next:boolean){if(disabled||lock.current||value===null)return;lock.current=true;setBusy(true);setError("");try{await saveReceiptAutoSave(businessId,next);setValue(next);}catch{setError("Could not save receipt preference. Try again.");}finally{lock.current=false;setBusy(false);}}
 return <View style={{gap:8,borderTopWidth:1,borderColor:C.border,paddingTop:12}}>
 <Text style={{fontSize:17,fontWeight:"800",color:C.text}}>Digital receipts</Text>
 <View style={{flexDirection:"row",alignItems:"center",gap:12}}><View style={{flex:1,gap:4}}><Text style={{color:C.text,fontWeight:"800"}}>Automatically save PDF after checkout</Text><Text style={{color:C.muted}}>No printer or file picker required. PDFs are saved privately on this device. You can always regenerate a receipt from sales history.</Text></View><Switch accessibilityLabel="Automatically save receipt PDF" value={value??false} disabled={disabled||busy||value===null} onValueChange={v=>void change(v)} trackColor={{false:C.border,true:C.greenMid}}/></View>
 <Text style={{color:C.muted}}>PDFs are non-fiscal transaction records. Backups contain the sales, not generated PDF files. Share receipts externally to retain copies before reset or restore.</Text>
 {busy||value===null&&!error?<LoadingNotice label={busy?"Saving preference…":"Loading receipt preference…"}/>:null}
 {error?<InlineNotice tone="error" message={error}/>:null}{value===null&&error?<Button compact secondary label="Retry" onPress={()=>setAttempt(v=>v+1)}/>:null}
 </View>;
}
