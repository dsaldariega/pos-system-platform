import React from "react";
import {Text,View,useWindowDimensions} from "react-native";
import {SummaryCard,Panel,Button} from "./ui";
import {useTheme} from "../context/theme";
import {dashboardColumns,operationalLayout,UI_TYPE} from "../theme/ui-metrics";
import {salesPercentage,stockHealth} from "../features/pos/dashboard-metrics";
export type DashboardMetrics={today:number;yesterday:number;month:number;previousMonth:number;count:number;out:number;low:number;products:number;refunds?:{today:number;month:number;grossToday:number;grossMonth:number}};
export function DashboardSummary({metrics,money}:{metrics:DashboardMetrics|null;money:(n:number)=>string}){
 const {colors:C}=useTheme(),{width,height}=useWindowDimensions(),[measured,setMeasured]=React.useState(0);
 const layout=operationalLayout(width,height),contentWidth=measured||width-(layout.sideNav?layout.navWidth:0)-48;
 const columns=dashboardColumns(contentWidth);
 const health=metrics?stockHealth(metrics.out,metrics.low,metrics.products):"healthy";
 const cards=[
 {label:metrics?.refunds?"Today’s net sales":"Today’s gross sales",value:metrics?money(metrics.today):"—",prior:metrics?"Yesterday · "+money(metrics.yesterday):"Preparing comparison",comparison:metrics?salesPercentage(metrics.today,metrics.yesterday):null,breakdown:metrics?.refunds?"Gross "+money(metrics.refunds.grossToday)+" · Refunds "+money(metrics.refunds.today):undefined,sales:true,color:C.text},
 {label:metrics?.refunds?"Monthly net sales":"Monthly gross sales",value:metrics?money(metrics.month):"—",prior:metrics?"Previous month · "+money(metrics.previousMonth):"Preparing comparison",comparison:metrics?salesPercentage(metrics.month,metrics.previousMonth):null,breakdown:metrics?.refunds?"Gross "+money(metrics.refunds.grossMonth)+" · Refunds "+money(metrics.refunds.month):undefined,sales:true,color:C.text},
 {label:"Transactions",value:metrics?String(metrics.count):"—",prior:"Recorded sales today",color:C.text},
 {label:"Out of stock",value:metrics?String(metrics.out):"—",prior:"Products with zero stock",color:metrics?.out?C.red:C.text},
 {label:"Low stock products",value:metrics?String(metrics.low):"—",prior:metrics?metrics.out+" out · "+metrics.low+" low · "+metrics.products+" total":"Products monitored",color:health==="critical"?C.red:health==="restock"?C.warning:C.success}
 ];
 return <View onLayout={e=>setMeasured(Math.round(e.nativeEvent.layout.width))} style={{gap:10}}>{Array.from({length:Math.ceil(cards.length/columns)},(_,row)=> <View key={row} style={{flexDirection:"row",alignItems:"stretch",gap:10}}>{cards.slice(row*columns,(row+1)*columns).map(card=>{
 const change=card.comparison;
 const tone=change==null||change===0?C.muted:change>0?C.success:C.red;
 return <View key={card.label} style={{flex:1,minWidth:0}}><SummaryCard style={{flex:1,minHeight:174,padding:14,gap:8}}>
 <Text style={{color:C.muted,fontSize:UI_TYPE.body,fontWeight:"700",lineHeight:22}}>{card.label}</Text>
 <Text adjustsFontSizeToFit numberOfLines={1} style={{fontSize:28,fontWeight:"900",color:card.color,fontVariant:["tabular-nums"]}}>{card.value}</Text>
 <View style={{gap:5}}><Text style={{fontSize:UI_TYPE.caption,color:C.muted}}>{card.prior}</Text>{card.breakdown?<Text style={{fontSize:UI_TYPE.caption,color:C.muted}}>{card.breakdown}</Text>:null}
 {card.sales?<Text accessibilityLabel={change==null?"No previous-period baseline":(change===0?"Unchanged":change>0?"Increase":"Decrease")+" "+Math.abs(change).toFixed(1)+" percent"} style={{color:tone,fontSize:UI_TYPE.emphasis,fontWeight:"900",fontVariant:["tabular-nums"]}}>{!metrics?"—":change==null?"No previous-period baseline":change===0?"— 0.0%":(change>0?"↑ ":"↓ ")+Math.abs(change).toFixed(1)+"%"}</Text>:null}
 </View></SummaryCard></View>;
 })}</View>)}</View>;
}
export type DashboardStockAlert={id:number;name:string;sku:string;stockLabel:string;thresholdLabel:string;out:boolean};
export function DashboardStockWarnings({alerts,out,low,total,onInventory}:{alerts:readonly DashboardStockAlert[];out:number;low:number;total:number;onInventory:()=>void}){
 const {colors:C}=useTheme(),health=stockHealth(out,low,total);
 return <Panel><View style={{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:8}}><Text style={{flex:1,color:C.text,fontSize:UI_TYPE.body,fontWeight:"900"}}>Low stock warning · {alerts.length}</Text><Text style={{fontSize:UI_TYPE.caption,fontWeight:"900",color:health==="critical"?C.red:health==="restock"?C.warning:C.success}}>{health==="critical"?"CRITICAL":health==="restock"?"RESTOCK SOON":"HEALTHY"}</Text><Button compact secondary label="Inventory" onPress={onInventory}/></View>
 <Text style={{color:C.muted,fontSize:UI_TYPE.body}}>{out} out of stock · {low} below threshold · {total} products monitored</Text>
 {alerts.length?alerts.slice(0,5).map(p=><View key={p.id} style={{flexDirection:"row",alignItems:"center",gap:8,paddingVertical:9,borderBottomWidth:1,borderBottomColor:C.border}}><View style={{flex:1,minWidth:0,gap:3}}><Text style={{color:C.text,fontSize:UI_TYPE.emphasis,fontWeight:"800"}}>{p.name}</Text><Text style={{color:C.muted,fontSize:UI_TYPE.caption}}>{p.sku} · Threshold {p.thresholdLabel}</Text></View><Text style={{color:p.out?C.red:C.warning,fontSize:UI_TYPE.body,fontWeight:"800"}}>{p.out?"OUT OF STOCK":p.stockLabel}</Text></View>):<Text style={{color:C.muted,fontSize:UI_TYPE.body}}>{total?"All products are above their configured low-stock thresholds.":"Add products to monitor inventory."}</Text>}
 </Panel>;
}
