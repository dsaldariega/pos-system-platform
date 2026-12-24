import {CategorySalesPanel} from "../components/category-sales-panel";
import React,{useEffect,useState} from "react";
import {ScrollView,Text,View} from "react-native";
import {Button,Panel,SummaryCard,ScreenHeader} from "../components/ui";
import {DataTable} from "../components/data-table";
import {useTheme} from "../context/theme";
import type {CanonicalSession} from "../db/canonical-session";
import type {CanonicalReports} from "../db/canonical-reports";
import type {OperationalProduct} from "../db/operational-catalog";
import type {OperationalTab} from "../components/operational-navigation";
import {presentCanonicalProduct} from "../features/pos/catalog-presentation";
const money=(n:number)=>"₱"+(n/100).toFixed(2);
export function CanonicalDashboardScreen({session,items,onNavigate}:{session:CanonicalSession;items:OperationalProduct[];onNavigate:(t:OperationalTab)=>void}){
 const {colors:C}=useTheme();const [data,setData]=useState<CanonicalReports|null>(null),[error,setError]=useState(""),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setError("");session.reports().then(r=>{if(active)setData(r);}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[session,attempt]);
 const out=items.filter(p=>p.stockQuantity===0),low=items.filter(p=>p.stockQuantity>0&&p.stockQuantity<=p.lowStockQuantity);
 const cards=[{label:"Today’s sales",value:data?money(data.todayCentavos):"—",detail:data?"Yesterday "+money(data.yesterdayCentavos)+(data.yesterdayCentavos?" · "+((data.todayCentavos-data.yesterdayCentavos)/data.yesterdayCentavos*100).toFixed(1)+"%":""):"Preparing comparison",color:C.text},{label:"Monthly sales",value:data?money(data.monthCentavos):"—",detail:data?"Previous month "+money(data.previousMonthCentavos)+(data.previousMonthCentavos?" · "+((data.monthCentavos-data.previousMonthCentavos)/data.previousMonthCentavos*100).toFixed(1)+"%":""):"Preparing comparison",color:C.text},{label:"Transactions",value:data?String(data.todayCount):"—",detail:"Orders recorded today",color:C.text},{label:"Out of stock",value:String(out.length),detail:"Products needing restock",color:C.red},{label:"Low stock products",value:String(low.length),detail:items.length+" products monitored",color:low.length?C.warning:C.success}];
 return <ScrollView contentContainerStyle={{gap:10,paddingBottom:10}}><ScreenHeader title="Dashboard"/>
 {error?<View style={{gap:6}}><Text accessibilityRole="alert" style={{color:C.red}}>{error}</Text><Button compact secondary label="Retry reports" onPress={()=>setAttempt(v=>v+1)}/></View>:null}
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:8,alignItems:"stretch"}}>{cards.map(card=><View key={card.label} style={{flexBasis:"18%",minWidth:120,flexGrow:1}}><SummaryCard><Text style={{color:C.muted,fontSize:12,fontWeight:"700",minHeight:32}}>{card.label}</Text><Text style={{color:card.color,fontSize:22,fontWeight:"900"}}>{card.value}</Text><Text style={{color:C.muted,fontSize:10}}>{card.detail}</Text></SummaryCard></View>)}</View>
 {data?<CategorySalesPanel categorySales={data.categorySales} money={money}/>:null}
 <Panel><View style={{flexDirection:"row",alignItems:"center",gap:8}}><Text style={{flex:1,color:C.text,fontSize:13,fontWeight:"900"}}>Low stock warning · {out.length+low.length}</Text><Button compact secondary label="Inventory" onPress={()=>onNavigate("Inventory")}/></View>
 {[...out,...low].slice(0,5).map(p=><View key={p.id} style={{flexDirection:"row",alignItems:"center",paddingVertical:6,borderBottomWidth:1,borderColor:C.border,gap:8}}><Text style={{flex:1,color:C.text}}>{p.name}</Text><Text style={{color:p.stockQuantity===0?C.red:C.warning}}>{presentCanonicalProduct(p).stockLabel}</Text></View>)}
 {!out.length&&!low.length?<Text style={{color:C.muted}}>No low-stock products.</Text>:null}</Panel>
 <Panel><View style={{flexDirection:"row",alignItems:"center",gap:8}}><Text style={{flex:1,color:C.text,fontWeight:"900"}}>Recent sales</Text><Button compact secondary label="View reports" onPress={()=>onNavigate("Reports")}/></View>
 {data?<DataTable rows={data.sales.slice(0,8)} minWidth={450} keyExtractor={s=>s.source+":"+s.id} columns={[{key:"invoice",label:"INVOICE",width:140,render:s=><Text style={{color:C.text}}>{s.invoice_no}</Text>},{key:"date",label:"DATE / TIME",width:170,render:s=><Text style={{color:C.muted}}>{s.created_at}</Text>},{key:"total",label:"TOTAL",width:120,render:s=><Text style={{color:C.text,fontWeight:"800"}}>{money(s.total_centavos)}</Text>}]}/>:<Text style={{color:C.muted}}>{error?"Sales unavailable":"Preparing sales…"}</Text>}</Panel></ScrollView>;
}
