import React from "react";
import {Text,View,useWindowDimensions} from "react-native";
import {SummaryCard,Panel,Button} from "./ui";
import {useTheme} from "../context/theme";
import {salesPercentage,stockHealth} from "../features/pos/dashboard-metrics";
export type DashboardMetrics={today:number;yesterday:number;month:number;previousMonth:number;count:number;out:number;low:number;products:number};
export function DashboardSummary({metrics,money}:{metrics:DashboardMetrics|null;money:(n:number)=>string}){
 const {colors:C}=useTheme(),{width}=useWindowDimensions();
 const health=metrics?stockHealth(metrics.out,metrics.low,metrics.products):"healthy";
 const cards=[
 {label:"Today’s sales",value:metrics?money(metrics.today):"—",prior:metrics?"Yesterday · "+money(metrics.yesterday):"Preparing comparison",comparison:metrics?salesPercentage(metrics.today,metrics.yesterday):null,sales:true,color:C.text},
 {label:"Monthly sales",value:metrics?money(metrics.month):"—",prior:metrics?"Previous month · "+money(metrics.previousMonth):"Preparing comparison",comparison:metrics?salesPercentage(metrics.month,metrics.previousMonth):null,sales:true,color:C.text},
 {label:"Transactions",value:metrics?String(metrics.count):"—",prior:"Recorded sales today",color:C.text},
 {label:"Out of stock",value:metrics?String(metrics.out):"—",prior:"Products with zero stock",color:metrics?.out?C.red:C.text},
 {label:"Low stock products",value:metrics?String(metrics.low):"—",prior:metrics?metrics.out+" out · "+metrics.low+" low · "+metrics.products+" total":"Products monitored",color:health==="critical"?C.red:health==="restock"?C.warning:C.success}
 ];
 return <View style={{flexDirection:"row",flexWrap:"wrap",alignItems:"stretch",gap:10}}>{cards.map(card=>{
 const change=card.comparison;
 const tone=change==null||change===0?C.muted:change>0?C.success:C.red;
 return <View key={card.label} style={{flexBasis:width>1000?"18%":width>760?"30%":"47%",flexGrow:1,minWidth:130}}><SummaryCard style={{minHeight:144,padding:14,gap:8}}>
 <Text style={{color:C.muted,fontSize:12,fontWeight:"700",lineHeight:17,minHeight:34}}>{card.label}</Text>
 <Text adjustsFontSizeToFit numberOfLines={1} style={{fontSize:22,fontWeight:"900",color:card.color,fontVariant:["tabular-nums"]}}>{card.value}</Text>
 <View style={{gap:5}}><Text style={{fontSize:11,color:C.muted}}>{card.prior}</Text>
 {card.sales?<Text accessibilityLabel={change==null?"No previous-period baseline":(change===0?"Unchanged":change>0?"Increase":"Decrease")+" "+Math.abs(change).toFixed(1)+" percent"} style={{color:tone,fontSize:13,fontWeight:"900",fontVariant:["tabular-nums"]}}>{!metrics?"—":change==null?"No previous-period baseline":change===0?"— 0.0%":(change>0?"↑ ":"↓ ")+Math.abs(change).toFixed(1)+"%"}</Text>:null}
 </View></SummaryCard></View>;
 })}</View>;
}
export type DashboardStockAlert={id:number;name:string;sku:string;stockLabel:string;thresholdLabel:string;out:boolean};
export function DashboardStockWarnings({alerts,out,low,total,onInventory}:{alerts:readonly DashboardStockAlert[];out:number;low:number;total:number;onInventory:()=>void}){
 const {colors:C}=useTheme(),health=stockHealth(out,low,total);
 return <Panel><View style={{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:8}}><Text style={{flex:1,color:C.text,fontSize:14,fontWeight:"900"}}>Low stock warning · {alerts.length}</Text><Text style={{fontSize:11,fontWeight:"900",color:health==="critical"?C.red:health==="restock"?C.warning:C.success}}>{health==="critical"?"CRITICAL":health==="restock"?"RESTOCK SOON":"HEALTHY"}</Text><Button compact secondary label="Inventory" onPress={onInventory}/></View>
 <Text style={{color:C.muted,fontSize:12}}>{out} out of stock · {low} below threshold · {total} products monitored</Text>
 {alerts.length?alerts.slice(0,5).map(p=><View key={p.id} style={{flexDirection:"row",alignItems:"center",gap:8,paddingVertical:9,borderBottomWidth:1,borderBottomColor:C.border}}><View style={{flex:1,minWidth:0,gap:3}}><Text style={{color:C.text,fontSize:13,fontWeight:"800"}}>{p.name}</Text><Text style={{color:C.muted,fontSize:11}}>{p.sku} · Threshold {p.thresholdLabel}</Text></View><Text style={{color:p.out?C.red:C.warning,fontSize:12,fontWeight:"800"}}>{p.out?"OUT OF STOCK":p.stockLabel}</Text></View>):<Text style={{color:C.muted,fontSize:12}}>{total?"All products are above their configured low-stock thresholds.":"Add products to monitor inventory."}</Text>}
 </Panel>;
}
