import React,{useEffect,useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop,Input} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {CanonicalSession} from "../../db/canonical-session";
import type {OperationalProduct} from "../../db/operational-catalog";
import type {SerialTables} from "../../db/serial-inventory";
import {localDateKey} from "../pos/report-period";
export function SerialManager({session,product,onClose,onSaved}:{session:CanonicalSession;product?:OperationalProduct;onClose:()=>void;onSaved:()=>Promise<void>}){
 const {colors:C}=useTheme(),lock=useRef(false);
 const [records,setRecords]=useState<SerialTables|null>(null),[query,setQuery]=useState(""),[input,setInput]=useState(""),[days,setDays]=useState("365"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setRecords(null);setError("");session.serialRecords().then(v=>{if(active)setRecords(v);}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[session,attempt]);
 const rows=records?.units.filter(u=>(!product||u.product_id===product.id)&&String(u.serial).includes(query.trim().toUpperCase()))??[];
 const today=localDateKey(new Date());
 function close(){if(!lock.current)onClose();}
 async function save(){if(!product||lock.current||!records)return;lock.current=true;setBusy(true);setError("");
  try{const values=input.split(/[,;\n]+/).map(v=>v.trim()).filter(Boolean);
   if(product.serialTracking)await session.inventory.receiveSerials(session.businessId,product.id,values);
   else{if(!/^\d+$/.test(days.trim()))throw Error("Enter whole warranty days.");await session.inventory.enrollSerials(session.businessId,product.id,values,Number(days));}
  }catch(e){setError(String(e));lock.current=false;setBusy(false);return;}
  try{await onSaved();}finally{lock.current=false;setBusy(false);onClose();}
 }
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0009"}}><DialogBackdrop onClose={close}/><View style={{alignSelf:"center",width:"100%",maxWidth:700,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:8}}>
 <Text style={{color:C.text,fontSize:20,fontWeight:"900"}}>{product?"Serial inventory · "+product.name:"Serial and warranty lookup"}</Text>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8}}>
 {!records?<Text style={{color:C.muted}}>{error?"Unable to load serial records.":"Loading serials…"}</Text>:<>
 {product?<><Text style={{color:C.muted}}>{product.serialTracking?"Receive new units by entering their serial numbers.":"Enroll exactly "+product.stockQuantity+" existing pieces. Tracking cannot currently be disabled."}</Text><Input value={input} placeholder="Serial numbers, separated by commas" onChangeText={v=>{if(!lock.current)setInput(v);}}/>{!product.serialTracking?<><Text style={{color:C.text}}>Warranty days (0 = none)</Text><Input value={days} keyboardType="number-pad" onChangeText={v=>{if(!lock.current)setDays(v);}}/></>:<Text style={{color:C.muted}}>Warranty: {product.serialTracking.warrantyDays} days</Text>}</>:null}
 <Input value={query} onChangeText={setQuery} placeholder="Search serial number"/>
 <Text style={{color:C.muted}}>{rows.length} matching serials · showing up to 100</Text>
 {rows.slice(0,100).map(u=><View key={String(u.product_id)+":"+String(u.serial)} style={{borderBottomWidth:1,borderBottomColor:C.border,paddingVertical:6,gap:3}}><Text style={{color:C.text,fontWeight:"800"}}>{String(u.serial)}</Text><Text style={{color:C.muted}}>{u.sale_id===null?"Available":"Sold · Sale #"+u.sale_id+" · Line "+u.line_no}{!product?" · Product #"+u.product_id:""}</Text>{u.sale_id!==null?<Text style={{color:typeof u.warranty_until==="string"&&u.warranty_until>=today?C.success:C.muted}}>{u.warranty_until?"Warranty through "+u.warranty_until+(String(u.warranty_until)<today?" · Expired":" · Active"):"No warranty"}</Text>:null}</View>)}
 </>}
 {error?<Text accessibilityRole="alert" style={{color:C.red}}>{error}</Text>:null}</ScrollView>
 <View style={{flexDirection:"row",justifyContent:"flex-end",gap:8}}><Button compact secondary label="Close" disabled={busy} onPress={close}/>{!records&&error?<Button compact label="Retry" onPress={()=>setAttempt(v=>v+1)}/>:null}{product&&records?<Button compact label={busy?"Saving…":product.serialTracking?"Receive serials":"Enable serial tracking"} disabled={busy||!!product.serialTracking&&!input.trim()} onPress={()=>void save()}/>:null}</View>
 </View></View></Modal>;
}
