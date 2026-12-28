import {UI_TYPE} from "../../theme/ui-metrics";
import React,{useEffect,useRef,useState} from "react";
import {Switch,Text,View,Platform} from "react-native";
import {receiptDirectory} from "../receipts/receipt-files";
import {Button,InlineNotice,LoadingNotice} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {loadReceiptAutoSave,saveReceiptAutoSave} from "../receipts/receipt-service";
export function ReceiptSettings({businessId,disabled=false}:{businessId:string;disabled?:boolean}){
 const {colors:C}=useTheme(),lock=useRef(false),[value,setValue]=useState<boolean|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setError("");setValue(null);loadReceiptAutoSave(businessId).then(v=>{if(active)setValue(v);}).catch(()=>{if(active)setError("Could not load receipt preferences.");});return()=>{active=false;};},[businessId,attempt]);
 async function change(next:boolean){if(disabled||lock.current||value===null)return;lock.current=true;setBusy(true);setError("");try{await saveReceiptAutoSave(businessId,next);setValue(next);}catch{setError("Could not save receipt preference. Try again.");}finally{lock.current=false;setBusy(false);}}
 let location="Private app storage / unipos-receipts/";try{location=receiptDirectory();}catch{/* storage may be unavailable */}
 return <View style={{gap:8,borderTopWidth:1,borderColor:C.border,paddingTop:12}}>
 <Text style={{fontSize:17,fontWeight:"800",color:C.text}}>Digital receipts</Text>
 <View style={{flexDirection:"row",alignItems:"center",gap:12}}><View style={{flex:1,gap:4}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Automatically save PDF after checkout</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>No printer or file picker required. PDFs are saved privately on this device. You can always regenerate a receipt from sales history.</Text></View><Switch accessibilityLabel="Automatically save receipt PDF" value={value??false} disabled={disabled||busy||value===null} onValueChange={v=>void change(v)} trackColor={{false:C.border,true:C.greenMid}}/></View>
 <View style={{gap:4,padding:10,borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl,backgroundColor:C.surfaceAlt}}>
 <Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Receipt storage</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Private UniPOS storage. Normal file managers cannot browse this directory.</Text>
 <Text selectable style={{color:C.muted,fontSize:UI_TYPE.caption}}>{location}</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.text}}>Open Reports → Sales history → View transaction to save or share a receipt.</Text>
 {Platform.OS==="android"?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Use Export to folder to save a separate copy in a folder you choose, such as Documents/UniPOS/Receipts. No folder picker appears during automatic checkout.</Text>:null}
 </View>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>PDFs are non-fiscal transaction records. Backups contain the sales, not generated PDF files. Export receipts externally to retain copies before reset, restore or uninstall.</Text>
 {busy||value===null&&!error?<LoadingNotice label={busy?"Saving preference…":"Loading receipt preference…"}/>:null}
 {error?<InlineNotice tone="error" message={error}/>:null}{value===null&&error?<Button compact secondary label="Retry" onPress={()=>setAttempt(v=>v+1)}/>:null}
 </View>;
}
