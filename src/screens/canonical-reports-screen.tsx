import {DialogBackdrop} from "@/components/ui";
import {localDateKey,validPeriod,inReportPeriod} from "../features/pos/report-period";
import {shareCsv} from "../features/inventory/retail-inventory-csv";
import {sumCentavos} from "../domain/selling";
import React,{useEffect,useState,useRef} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,Input,TablePanel,FilterDropdown} from "../components/ui";
import {DataTable} from "../components/data-table";
import {useTheme} from "../context/theme";
import type {CanonicalSession} from "../db/canonical-session";
import type {CanonicalReports,ReportSale,ReportLine} from "../db/canonical-reports";
const money=(v:number)=>"₱"+(v/100).toFixed(2);
export function CanonicalReportsScreen({session,activity=false}:{session:CanonicalSession;activity?:boolean}){
 const {colors:C}=useTheme();
 const [data,setData]=useState<CanonicalReports|null>(null),[error,setError]=useState(""),[search,setSearch]=useState(""),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setData(null);setError("");session.reports().then(v=>{if(active)setData(v);}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[session,attempt]);
 const [from,setFrom]=useState(""),[to,setTo]=useState(""),[kind,setKind]=useState("All"),[page,setPage]=useState(0),[exporting,setExporting]=useState(false);
 const [selected,setSelected]=useState<ReportSale|null>(null),[details,setDetails]=useState<ReportLine[]|null>(null),[detailError,setDetailError]=useState("");
 const exportLock=useRef(false);
 useEffect(()=>{setPage(0);},[from,to,kind,search,activity]);
 useEffect(()=>{let active=true;setDetails(null);setDetailError("");if(selected)session.saleDetails(selected.source,selected.id).then(v=>{if(active)setDetails(v);}).catch(e=>{if(active)setDetailError(String(e));});return()=>{active=false;};},[selected,session]);
 const text=(v:string,color=C.text)=><Text style={{fontSize:12,color}}>{v}</Text>;
 if(!data)return <View style={{flex:1,alignItems:"center",justifyContent:"center",gap:8}}><Text style={{color:error?C.red:C.muted}}>{error||"Preparing records…"}</Text>{error?<Button compact label="Retry" onPress={()=>setAttempt(v=>v+1)}/>:null}</View>;
 const query=search.trim().toLowerCase(),valid=validPeriod(from,to);
 const sales=valid?data.sales.filter(s=>inReportPeriod(s.created_at,from,to)&&(s.invoice_no+" "+s.created_at+" "+money(s.total_centavos)).toLowerCase().includes(query)):[];
 const movements=valid?data.activity.filter(m=>inReportPeriod(m.created_at,from,to)&&(kind==="All"||kind===m.kind)&&(m.name+" "+m.kind+" "+m.reference+" "+m.details).toLowerCase().includes(query)):[];
 const count=activity?movements.length:sales.length,lastPage=Math.max(0,Math.ceil(count/100)-1),current=Math.min(page,lastPage);
 function preset(value:"all"|"today"|"month"){const now=new Date(),today=localDateKey(now);setFrom(value==="all"?"":value==="today"?today:localDateKey(new Date(now.getFullYear(),now.getMonth(),1)));setTo(value==="all"?"":today);}
 async function exportRows(){if(exportLock.current||!valid)return;exportLock.current=true;setExporting(true);setError("");try{
 if(activity)await shareCsv("unipos-activity.csv",[["date_utc","product","action","change","recorded_balance_or_value","reference","details","source"],...movements.map(m=>[m.created_at,m.name,m.kind,m.change,m.balance,m.reference,m.details,m.source])]);
 else await shareCsv("unipos-sales.csv",[["invoice","date_utc","total_php","tender_php","change_php","source"],...sales.map(s=>[s.invoice_no,s.created_at,(s.total_centavos/100).toFixed(2),(s.tender_centavos/100).toFixed(2),(s.change_centavos/100).toFixed(2),s.source])]);
 }catch(e){setError(String(e));}finally{exportLock.current=false;setExporting(false);}}

 return <View style={{flex:1,minHeight:0,gap:8}}>

 <TablePanel style={{flex:1,minHeight:0}} title={activity?"Activity history":"Sales history"} search={<Input value={search} onChangeText={setSearch} placeholder="Search records…"/>} actions={<Button compact secondary label={exporting?"Exporting…":"Export CSV"} disabled={!valid||!count||exporting} onPress={()=>void exportRows()}/>}>
 <View style={{flexDirection:"row",flexWrap:"wrap",alignItems:"center",gap:6}}><Button compact secondary label="All dates" onPress={()=>preset("all")}/><Button compact secondary label="Today" onPress={()=>preset("today")}/><Button compact secondary label="This month" onPress={()=>preset("month")}/><View style={{flex:1,minWidth:125}}><Input value={from} onChangeText={setFrom} placeholder="From YYYY-MM-DD"/></View><View style={{flex:1,minWidth:125}}><Input value={to} onChangeText={setTo} placeholder="To YYYY-MM-DD"/></View>{activity?<FilterDropdown label="Action" value={kind} options={["All",...Array.from(new Set(data.activity.map(m=>m.kind))).sort()].map(v=>({label:v,value:v}))} onSelect={setKind}/>:null}</View>
 {!valid?text("Enter valid dates in chronological order.",C.red):null}{error?text(error,C.red):null}
 {text(count+" records"+(activity?"":" · Total "+money(sumCentavos(sales.map(s=>s.total_centavos)))),C.muted)}
 {activity?<DataTable fillHeight rows={movements.slice(current*100,(current+1)*100)} minWidth={760} keyExtractor={m=>m.key} columns={[
 {key:"time",label:"DATE / TIME (UTC)",width:150,render:m=>text(m.created_at,C.muted)},
 {key:"name",label:"PRODUCT",width:180,render:m=>text(m.name)},
 {key:"kind",label:"MOVEMENT",width:110,render:m=>text(m.kind)},
 {key:"delta",label:"CHANGE",width:100,render:m=>text(m.change||"—")},
 {key:"balance",label:"BALANCE / VALUE",width:100,render:m=>text(m.balance||"—")},
 {key:"ref",label:"REFERENCE",width:160,render:m=>text(m.reference)},{key:"details",label:"DETAILS",width:240,render:m=>text(m.details||"—")},{key:"source",label:"SOURCE",width:100,render:m=>text(m.source)}]}/>:<DataTable fillHeight rows={sales.slice(current*100,(current+1)*100)} minWidth={660} keyExtractor={s=>s.source+":"+s.id} columns={[
 {key:"invoice",label:"INVOICE",width:155,render:s=>text(s.invoice_no)},
 {key:"date",label:"DATE / TIME (UTC)",width:155,render:s=>text(s.created_at,C.muted)},
 {key:"total",label:"TOTAL",width:120,render:s=>text(money(s.total_centavos))},
 {key:"tender",label:"TENDER",width:120,render:s=>text(money(s.tender_centavos))},
 {key:"change",label:"CHANGE",width:120,render:s=>text(money(s.change_centavos))},{key:"detail",label:"DETAILS",width:100,render:s=><Button compact secondary label="View" onPress={()=>setSelected(s)}/>} ]}/>}
 <View style={{flexDirection:"row",justifyContent:"flex-end",alignItems:"center",gap:8}}><Button compact secondary label="Previous" disabled={current===0} onPress={()=>setPage(current-1)}/>{text("Page "+(current+1)+" of "+(lastPage+1))}<Button compact secondary label="Next" disabled={current===lastPage} onPress={()=>setPage(current+1)}/></View>
 </TablePanel>
 {selected?<Modal visible transparent animationType="fade" onRequestClose={()=>setSelected(null)}><View style={{flex:1,justifyContent:"center",backgroundColor:"#0009",padding:12}}><DialogBackdrop onClose={()=>setSelected(null)}/><ScrollView style={{width:"100%",maxWidth:650,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal}} contentContainerStyle={{padding:14,gap:8}}><Text style={{fontSize:18,fontWeight:"900",color:C.text}}>{selected.invoice_no}</Text>{text(selected.created_at+" UTC",C.muted)}
 {detailError?text(detailError,C.red):!details?text("Preparing transaction…",C.muted):details.map(l=><View key={l.lineNo} style={{gap:4,borderBottomWidth:1,borderColor:C.border,paddingVertical:8}}><Text style={{color:C.text,fontWeight:"800"}}>{l.productName} · {l.optionLabel}</Text>{text((l.category??"Unclassified (historical)")+" · "+l.stockLabel,C.muted)}{text("Recorded option price "+money(l.priceCentavos)+" · Line total "+money(l.totalCentavos))}</View>)}
 {text("Total "+money(selected.total_centavos))}{text("Tender "+money(selected.tender_centavos))}{text("Change "+money(selected.change_centavos))}<Button compact secondary label="Close" onPress={()=>setSelected(null)}/></ScrollView></View></Modal>:null}</View>;
}
