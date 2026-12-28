import {UI_TYPE} from "../theme/ui-metrics";
import {ProfitDialog,ProfitSummary} from "../features/reports/profit-dialog";
import {localDateKey} from "../features/pos/report-period";
import {formatStock} from "../domain/selling";
import React,{useEffect,useState} from "react";
import {ScrollView,Text,View} from "react-native";
import {Button} from "../components/ui";
import {CategorySalesPanel} from "../components/category-sales-panel";
import {DashboardSummary,DashboardStockWarnings} from "../components/dashboard-summary";
import {SalesHistoryTable} from "../components/sales-history-table";
import {useTheme} from "../context/theme";
import type {CanonicalSession} from "../db/canonical-session";
import {netSalesMetrics,type HistorySummary} from "../db/history-query";
import type {OperationalProduct} from "../db/operational-catalog";
import type {OperationalTab} from "../components/operational-navigation";
const money=(n:number)=>"₱"+(n/100).toFixed(2);
export function CanonicalDashboardScreen({session,items,onNavigate,revision=0}:{session:CanonicalSession;items:OperationalProduct[];onNavigate:(t:OperationalTab)=>void;revision?:number}){
 const {colors:C}=useTheme(),[data,setData]=useState<HistorySummary|null>(null),[error,setError]=useState(""),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setError("");setData(null);session.dashboard().then(r=>{if(active)setData(r);}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[session,attempt,revision]);
 const [profitOpen,setProfitOpen]=useState(false),[profitRevision,setProfitRevision]=useState(0),[profit,setProfit]=useState<Awaited<ReturnType<CanonicalSession["profit"]>>|null>(null),[profitError,setProfitError]=useState("");
 const today=localDateKey(new Date()),month=today.slice(0,7)+"-01";
 useEffect(()=>{let active=true;setProfit(null);setProfitError("");session.profit(month,today).then(v=>{if(active)setProfit(v);}).catch(()=>{if(active)setProfitError("Profit summary unavailable.");});return()=>{active=false;};},[session,month,today,revision,attempt,profitRevision]);
 const out=items.filter(p=>!p.service&&!p.madeToOrder&&p.stockQuantity===0),low=items.filter(p=>!p.service&&!p.madeToOrder&&p.stockQuantity>0&&p.stockQuantity<=p.lowStockQuantity);
 const metrics=data?{...netSalesMetrics(data),refunds:data.refunds?{today:data.refunds.todayRefundCentavos,month:data.refunds.monthRefundCentavos,grossToday:data.todayCentavos,grossMonth:data.monthCentavos}:undefined,count:data.todayCount,out:out.length,low:low.length,products:items.length}:null;
 return <ScrollView contentContainerStyle={{gap:10,paddingBottom:12}}>
 {error?<View style={{gap:6}}><Text accessibilityRole="alert" style={{fontSize:UI_TYPE.body,color:C.red}}>{error}</Text><Button compact secondary label="Retry reports" onPress={()=>setAttempt(v=>v+1)}/></View>:null}
 <DashboardSummary metrics={metrics} money={money}/>
 <View style={{backgroundColor:C.white,borderWidth:1,borderColor:C.border,borderRadius:C.radiusModal,padding:12,gap:8}}><View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:8}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"900"}}>Profit & expenses · This month</Text><Button compact secondary label="View details" onPress={()=>setProfitOpen(true)}/></View>{profit?<ProfitSummary data={profit}/>:<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{profitError||"Preparing profit summary…"}</Text>}</View>
 {profitOpen?<ProfitDialog session={session} onClose={()=>setProfitOpen(false)} onChanged={()=>setProfitRevision(v=>v+1)}/>:null}
 {data?<CategorySalesPanel categorySales={data.categorySales} money={money}/>:null}
 <DashboardStockWarnings alerts={[...out,...low].sort((a,b)=>a.stockQuantity-b.stockQuantity).map(v=>({id:v.id,name:v.name,sku:v.sku,stockLabel:formatStock(v.stockQuantity,v.stockUnit),thresholdLabel:formatStock(v.lowStockQuantity,v.stockUnit),out:v.stockQuantity===0}))} out={out.length} low={low.length} total={items.length} onInventory={()=>onNavigate("Inventory")}/>
 {data?<SalesHistoryTable sales={data.sales.map(s=>({id:s.id,key:s.source+":"+s.id,invoice_no:s.invoice_no,created_at:s.created_at,total_amount:s.total_centavos/100,item_count:s.item_count,items_summary:s.items_summary}))} limit={8} onViewAudit={()=>onNavigate("Activity")} onViewReport={()=>onNavigate("Reports")}/>:<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{error?"Sales unavailable":"Preparing sales…"}</Text>}
 </ScrollView>;
}
