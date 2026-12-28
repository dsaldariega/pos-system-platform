import {UI_TYPE} from "../../theme/ui-metrics";
import React,{useEffect,useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {CanonicalSession} from "../../db/canonical-session";
type Session=Pick<CanonicalSession,"kitchenQueue"|"advanceKitchen">;
export function KitchenDialog({session,onClose}:{session:Session;onClose:()=>void}){
 const {colors:C}=useTheme(),lock=useRef(false);
 const [rows,setRows]=useState<Awaited<ReturnType<Session["kitchenQueue"]>>>([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function reload(){setLoading(true);try{setRows(await session.kitchenQueue());setError("");}catch(e){setError(String(e));}finally{setLoading(false);}}
 useEffect(()=>{void reload();},[session]);
 async function advance(row:typeof rows[number]){if(lock.current)return;lock.current=true;setBusy(true);try{await session.advanceKitchen(row.sale_id,row.status);await reload();}catch(e){setError(String(e));}finally{lock.current=false;setBusy(false);}}
 const close=()=>{if(!lock.current)onClose();};
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0009"}}><DialogBackdrop onClose={close}/><View style={{alignSelf:"center",width:"100%",maxWidth:850,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:8}}>
 <Text style={{color:C.text,fontSize:UI_TYPE.heading,fontWeight:"900"}}>Kitchen orders</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Paid orders · preparation status only. Refunds do not automatically cancel preparation.</Text>
 <ScrollView style={{flexShrink:1}} contentContainerStyle={{gap:8}}>{loading?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Loading…</Text>:!rows.length?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>No active kitchen orders.</Text>:rows.map(row=><View key={row.sale_id} style={{borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl,padding:10,gap:6}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"900"}}>{row.invoice_no} · {row.status.toUpperCase()}</Text>{row.lines.map(l=><Text key={l.line_no} style={{fontSize:UI_TYPE.body,color:C.text}}>{l.stock_units} × {l.product_name} · {l.option_label}</Text>)}<Button compact label={row.status==="received"?"Start preparing":row.status==="preparing"?"Mark ready":"Complete order"} disabled={busy||loading} onPress={()=>void advance(row)}/></View>)}{error?<Text style={{fontSize:UI_TYPE.body,color:C.red}}>{error}</Text>:null}</ScrollView><View style={{flexDirection:"row",justifyContent:"flex-end",gap:8}}><Button compact secondary label="Refresh" disabled={busy||loading} onPress={()=>void reload()}/><Button compact label="Close" disabled={busy} onPress={close}/></View></View></View></Modal>;
}
