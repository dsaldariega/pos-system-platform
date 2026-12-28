import {UI_TYPE} from "../theme/ui-metrics";
import {netSalesMetrics} from "../db/history-query";
import {formatStock} from "../domain/selling";
import {sellableStock} from "../db/operational-catalog";
import {expiryAlertLabel} from "../features/inventory/expiry-status";
import React from "react";
import {Modal,Pressable,ScrollView,Text,View} from "react-native";
import {useTheme} from "../context/theme";
import {Button,DialogBackdrop} from "./ui";
import {salesPercentage} from "../features/pos/dashboard-metrics";
import type {SalesMetricsState} from "../features/pos/use-sales-metrics";
import type {OperationalProduct} from "../db/operational-catalog";
import {TOUCH_TARGET} from "../theme/ui-metrics";
const money=(v:number)=>"₱"+(v/100).toFixed(2);
export function SalesComparisonIndicator({state,onRetry,compact=false}:{state:SalesMetricsState;onRetry:()=>void;compact?:boolean}){
 const {colors:C}=useTheme();
 const net=state.status==="ready"?netSalesMetrics(state.data):null;
 const delta=net?salesPercentage(net.today,net.yesterday):null;
 const tone=delta===null||delta===0?C.muted:delta>0?C.success:C.red;
 const background=delta===null||delta===0?C.bg:delta>0?C.successBg:C.redBg;
 const label=state.status==="loading"?"Preparing…":state.status==="error"?"Unavailable":delta===null?money(net?.today??0):delta===0?"0.0%":(delta>0?"↑ ":"↓ ")+Math.abs(delta).toFixed(1)+"%";
 const detail=state.status==="error"?"Tap to retry":state.status==="loading"?"Sales":delta===null?"Net · no baseline":"Net vs yesterday";
 return <Pressable accessibilityRole={state.status==="error"?"button":"text"} accessibilityLabel={label+" "+detail} disabled={state.status!=="error"} onPress={onRetry} style={{minHeight:TOUCH_TARGET,justifyContent:"center",flexShrink:0,paddingHorizontal:compact?6:10,paddingVertical:4,borderRadius:C.radiusControl,borderWidth:1,borderColor:delta===null||delta===0?C.border:tone,backgroundColor:background}}>
  <Text style={{color:tone,fontSize:compact?12:14,fontWeight:"900",fontVariant:["tabular-nums"]}}>{label}</Text>
  <Text style={{color:tone,fontSize:10}}>{detail}</Text>
 </Pressable>;
}
function productExpiryAlerts(p:OperationalProduct,today?:string){return p.lots===undefined?(p.stockQuantity>0&&expiryAlertLabel(p.expiryDate,today)?[{label:expiryAlertLabel(p.expiryDate,today),date:p.expiryDate,batch:p.batchNumber}]:[]):p.lots.filter(l=>l.quantity>0&&expiryAlertLabel(l.expiry_date,today)).map(l=>({label:expiryAlertLabel(l.expiry_date,today),date:l.expiry_date,batch:l.batch_number}));}
export function getOperationalStockAlerts(items:readonly OperationalProduct[],expiry=false,today?:string){
 return items.filter(p=>!p.service&&!p.madeToOrder&&(sellableStock(p,today)<=p.lowStockQuantity||(expiry&&productExpiryAlerts(p,today).length>0))).sort((a,b)=>Number(a.stockQuantity>0)-Number(b.stockQuantity>0)||a.name.localeCompare(b.name));
}
export function StockAlertIndicator({count,loading,onPress,compact=false,disabled=false}:{count:number;loading:boolean;onPress:()=>void;compact?:boolean;disabled?:boolean}){
 const {colors:C}=useTheme();
 return <Pressable accessibilityRole="button" accessibilityLabel={loading?"Inventory alerts loading":count+" inventory alerts"} disabled={loading||disabled} onPress={onPress} style={{minHeight:TOUCH_TARGET,justifyContent:"center",flexShrink:0,paddingHorizontal:compact?6:10,borderRadius:C.radiusControl,borderWidth:1,borderColor:count?C.warning:C.border,backgroundColor:count?C.warningBg:C.bg,opacity:disabled?0.5:1}}>
  <Text style={{color:count?C.warning:C.muted,fontWeight:"900",fontSize:compact?12:13}}>⚠ {loading?"—":count}{compact?"":" alerts"}</Text>
 </Pressable>;
}
export function StockAlertsDialog({alerts,onClose,onInventory,expiry=false,today}:{alerts:readonly OperationalProduct[];expiry?:boolean;today?:string;onClose:()=>void;onInventory?:()=>void}){
 const {colors:C}=useTheme();
 const quantity=(p:OperationalProduct,value:number)=>formatStock(value,p.stockUnit);
 return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
  <View style={{flex:1,alignItems:"center",justifyContent:"center",padding:12,backgroundColor:"#0009"}}>
   <DialogBackdrop onClose={onClose}/>
   <View style={{width:"100%",maxWidth:560,maxHeight:"90%",backgroundColor:C.white,borderRadius:C.radiusCard,borderWidth:1,borderColor:C.border,padding:16,gap:10}}>
    <Text accessibilityRole="header" style={{color:C.text,fontSize:UI_TYPE.heading,fontWeight:"900"}}>Inventory alerts · {alerts.length}</Text>
    <ScrollView style={{flexGrow:0,flexShrink:1}}>{alerts.length?alerts.map(p=><View key={p.id} style={{flexDirection:"row",alignItems:"center",gap:8,paddingVertical:9,borderBottomWidth:1,borderBottomColor:C.border}}>
     <View style={{flex:1}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{p.name}</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{p.sku} · Threshold {quantity(p,p.lowStockQuantity)}</Text>{expiry?productExpiryAlerts(p,today).map((a,i)=><Text key={i} style={{fontSize:UI_TYPE.body,color:a.label==="Expired"?C.red:C.warning,fontWeight:"700"}}>{a.batch?a.batch+" · ":""}{a.label} · {a.date}</Text>):null}{p.lots!==undefined?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Sellable: {quantity(p,sellableStock(p,today))}</Text>:null}</View>
     <Text style={{fontSize:UI_TYPE.body,color:p.stockQuantity===0?C.red:p.stockQuantity<=p.lowStockQuantity?C.warning:C.muted,fontWeight:"800"}}>{p.stockQuantity===0?"Out of stock":quantity(p,p.stockQuantity)}</Text>
    </View>):<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>No inventory alerts.</Text>}</ScrollView>
    <View style={{flexDirection:"row",justifyContent:"flex-end",gap:8}}>{onInventory?<Button secondary label="Inventory" onPress={onInventory}/>:null}<Button label="Close" onPress={onClose}/></View>
   </View>
  </View>
 </Modal>;
}
