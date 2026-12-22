import React,{useEffect,useState} from "react";
import {Text,View} from "react-native";
import {Button,Input,SummaryCard,TablePanel} from "../components/ui";
import {DataTable} from "../components/data-table";
import {useTheme} from "../context/theme";
import type {CanonicalSession} from "../db/canonical-session";
import type {CanonicalReports} from "../db/canonical-reports";
const money=(v:number)=>"₱"+(v/100).toFixed(2);
export function CanonicalReportsScreen({session,activity=false}:{session:CanonicalSession;activity?:boolean}){
 const {colors:C}=useTheme();
 const [data,setData]=useState<CanonicalReports|null>(null),[error,setError]=useState(""),[search,setSearch]=useState(""),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setData(null);setError("");session.reports().then(v=>{if(active)setData(v);}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[session,attempt]);
 const text=(v:string,color=C.text)=><Text style={{fontSize:12,color}}>{v}</Text>;
 if(!data)return <View style={{flex:1,alignItems:"center",justifyContent:"center",gap:8}}><Text style={{color:error?C.red:C.muted}}>{error||"Preparing records…"}</Text>{error?<Button compact label="Retry" onPress={()=>setAttempt(v=>v+1)}/>:null}</View>;
 const query=search.trim().toLowerCase();
 return <View style={{flex:1,minHeight:0,gap:8}}>
 {!activity?<View style={{flexDirection:"row",gap:8}}>{[{label:"Sales today",value:money(data.todayCentavos)},{label:"Monthly revenue",value:money(data.monthCentavos)},{label:"Orders today",value:String(data.todayCount)}].map(v=><View key={v.label} style={{flex:1}}><SummaryCard><Text style={{color:C.muted,fontSize:12}}>{v.label}</Text><Text style={{color:C.text,fontWeight:"900",fontSize:18}}>{v.value}</Text></SummaryCard></View>)}</View>:null}
 <TablePanel style={{flex:1,minHeight:0}} title={activity?"Stock movement history":"Sales history"} search={<Input value={search} onChangeText={setSearch} placeholder="Search records…"/>}>
 {activity?<DataTable fillHeight rows={data.movements.filter(m=>(m.name+" "+m.kind+" "+m.reference).toLowerCase().includes(query))} minWidth={760} keyExtractor={m=>String(m.id)} columns={[
 {key:"time",label:"DATE / TIME",width:150,render:m=>text(m.created_at,C.muted)},
 {key:"name",label:"PRODUCT",width:180,render:m=>text(m.name)},
 {key:"kind",label:"MOVEMENT",width:110,render:m=>text(m.kind)},
 {key:"delta",label:"CHANGE",width:100,render:m=>text((m.delta>0?"+":"")+(m.stock_unit==="gram"?m.delta/1000+" kg":m.delta+" pcs"),m.delta>0?C.success:C.red)},
 {key:"balance",label:"BALANCE",width:100,render:m=>text(m.stock_unit==="gram"?m.balance_after/1000+" kg":m.balance_after+" pcs")},
 {key:"ref",label:"REFERENCE",width:160,render:m=>text(m.reference)}]}/>:<DataTable fillHeight rows={data.sales.filter(s=>(s.invoice_no+" "+s.created_at+" "+money(s.total_centavos)).toLowerCase().includes(query))} minWidth={660} keyExtractor={s=>s.source+":"+s.id} columns={[
 {key:"invoice",label:"INVOICE",width:155,render:s=>text(s.invoice_no)},
 {key:"date",label:"DATE / TIME",width:155,render:s=>text(s.created_at,C.muted)},
 {key:"total",label:"TOTAL",width:120,render:s=>text(money(s.total_centavos))},
 {key:"tender",label:"TENDER",width:120,render:s=>text(money(s.tender_centavos))},
 {key:"change",label:"CHANGE",width:120,render:s=>text(money(s.change_centavos))}]}/>}
 </TablePanel></View>;
}
