import {formatPhilippineDateTime} from "./report-period";
import {UI_TYPE} from "../../theme/ui-metrics";
import React from "react";
import {Alert,Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop,InlineNotice} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {HeldOrder} from "../../db/held-orders";
export function HeldOrdersDialog({rows,busy,canResume,error,onClose,onResume,onDiscard}:{rows:HeldOrder[];busy:boolean;canResume:boolean;error:string;onClose:()=>void;onResume:(id:number)=>void;onDiscard:(id:number)=>void}){
 const {colors:C}=useTheme();const close=()=>{if(!busy)onClose();};
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0009"}}><DialogBackdrop onClose={close}/><View style={{alignSelf:"center",width:"100%",maxWidth:820,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:18,gap:12}}>
 <Text accessibilityRole="header" style={{color:C.text,fontSize:UI_TYPE.heading,fontWeight:"900"}}>Held orders</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Stock is not reserved. Prices and availability are checked on resume.</Text>
 {!canResume?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Complete or hold the current order before resuming another.</Text>:null}
 {error?<InlineNotice tone="error" message={error}/>:null}
 <ScrollView style={{flexShrink:1}} contentContainerStyle={{gap:8}}>{!rows.length?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>No held orders.</Text>:rows.map(r=><View key={r.id} style={{gap:6,borderBottomWidth:1,borderColor:C.border,paddingVertical:8}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Order #{r.id} · ₱{(r.totalCentavos/100).toFixed(2)}</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{r.lines.length} line(s) · {formatPhilippineDateTime(r.created_at)}</Text><View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}><Button compact label="Resume" disabled={busy||!canResume} onPress={()=>onResume(r.id)}/><Button compact secondary label="Discard" disabled={busy} onPress={()=>Alert.alert("Discard held order?","This unfinished order will be removed.",[{text:"Cancel",style:"cancel"},{text:"Discard",style:"destructive",onPress:()=>onDiscard(r.id)}])}/></View></View>)}</ScrollView>
 <Button compact secondary label="Close" disabled={busy} onPress={close}/></View></View></Modal>;
}
