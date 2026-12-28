import React,{useEffect,useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop,Input,FilterDropdown,InlineNotice,LoadingNotice} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {CanonicalSession} from "../../db/canonical-session";
import {localDateKey,validDateKey} from "../pos/report-period";
import {parseScaledInput} from "../pos/quantity-input";
export type ProfitSession=Pick<CanonicalSession,"profit"|"expenses"|"addExpense"|"voidExpense">;
const money=(n:number|null)=>n===null?"Incomplete":(n<0?"−":"")+"₱"+(Math.abs(n)/100).toLocaleString("en-PH",{minimumFractionDigits:2,maximumFractionDigits:2});
export function ProfitSummary({data}:{data:Awaited<ReturnType<CanonicalSession["profit"]>>}){
 const {colors:C}=useTheme();
 const rows:[string,number|null][]=[["Gross sales",data.grossSales],["Refunds",-data.refunds],["Net sales",data.netSales],["Cost of goods sold",data.cogs],["Gross profit",data.grossProfit],["Operating expenses",data.expenses],["Estimated net earnings",data.netEarnings]];
 return <View style={{gap:8}}>{rows.map(([label,value])=><View key={label} style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:10,borderBottomWidth:1,borderColor:C.border,paddingVertical:6}}><Text style={{color:C.text,flex:1,fontWeight:label==="Estimated net earnings"?"900":"600"}}>{label}</Text><Text style={{color:value===null?C.muted:value<0?C.red:label==="Estimated net earnings"?C.success:C.text,fontWeight:"800",fontVariant:["tabular-nums"]}}>{money(value)}</Text></View>)}
 {data.cogs===null?<InlineNotice tone="warning" message={"Profit is incomplete: "+data.unknownLines+" sale lines with unknown cost, "+data.legacySales+" historical sales and "+data.unknownReturns+" stock returns without known cost. Known sale cost: "+money(data.knownCost)+". Known cost restored: "+money(data.restoredCost)+"."}/>:null}
 <Text style={{color:C.muted}}>Estimated operating earnings, not a full accounting statement. Inventory purchases are not deducted twice as expenses. Inventory losses, taxes, owner withdrawals and other unrecorded costs are not included.</Text>
 </View>;
}
export function ProfitDialog({session,onClose,initialFrom,initialTo,onChanged}:{session:ProfitSession;onClose:()=>void;initialFrom?:string;initialTo?:string;onChanged?:()=>void}){
 const {colors:C}=useTheme(),lock=useRef(false),today=localDateKey(new Date());
 const [from,setFrom]=useState(initialFrom&&validDateKey(initialFrom)?initialFrom:today.slice(0,7)+"-01"),[to,setTo]=useState(initialTo&&validDateKey(initialTo)?initialTo:today);
 const [tab,setTab]=useState<"profit"|"expenses">("profit"),[page,setPage]=useState(0),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[loadError,setLoadError]=useState(""),[message,setMessage]=useState("");
 const [data,setData]=useState<Awaited<ReturnType<ProfitSession["profit"]>>|null>(null),[expenses,setExpenses]=useState<Awaited<ReturnType<ProfitSession["expenses"]>>|null>(null);
 const [day,setDay]=useState(today),[category,setCategory]=useState("Rent"),[description,setDescription]=useState(""),[amount,setAmount]=useState(""),[adding,setAdding]=useState(false),[voiding,setVoiding]=useState<number|null>(null),[reason,setReason]=useState("");
 const valid=validDateKey(from)&&validDateKey(to)&&from<=to;
 useEffect(()=>{let active=true;setData(null);setExpenses(null);setLoadError("");if(valid){const task=tab==="profit"?session.profit(from,to).then(v=>{if(active)setData(v);}):session.expenses(from,to,page).then(v=>{if(active)setExpenses(v);});task.catch(e=>{if(active)setLoadError(e instanceof Error?e.message:String(e));});}return()=>{active=false;};},[session,from,to,page,revision,tab,valid]);
 function period(kind:"today"|"week"|"month"|"year"){const d=new Date();if(kind==="week")d.setDate(d.getDate()-((d.getDay()+6)%7));else if(kind==="month")d.setDate(1);else if(kind==="year")d.setMonth(0,1);setFrom(localDateKey(d));setTo(localDateKey(new Date()));setPage(0);}
 async function perform(action:()=>Promise<unknown>,notice:string){if(lock.current)return;lock.current=true;setBusy(true);setError("");setMessage("");try{await action();setAdding(false);setVoiding(null);setReason("");setAmount("");setDescription("");setMessage(notice);setRevision(v=>v+1);onChanged?.();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);lock.current=false;}}
 function close(){if(!lock.current)onClose();}
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0009"}}><DialogBackdrop onClose={close}/><View style={{alignSelf:"center",width:"100%",maxWidth:760,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:10}}>
 <Text accessibilityRole="header" style={{color:C.text,fontSize:20,fontWeight:"900"}}>Profit & expenses</Text>
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}><Button compact secondary={tab!=="profit"} label="Profit summary" disabled={busy} onPress={()=>setTab("profit")}/><Button compact secondary={tab!=="expenses"} label="Expenses" disabled={busy} onPress={()=>setTab("expenses")}/></View>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:10}}>
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>{(["today","week","month","year"] as const).map(k=><Button key={k} compact secondary label={k[0].toUpperCase()+k.slice(1)} disabled={busy} onPress={()=>period(k)}/>)}</View>
 <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}><View style={{flex:1,minWidth:140,gap:4}}><Text style={{color:C.muted}}>From (YYYY-MM-DD)</Text><Input value={from} editable={!busy} onChangeText={v=>{setFrom(v);setPage(0);}}/></View><View style={{flex:1,minWidth:140,gap:4}}><Text style={{color:C.muted}}>To (YYYY-MM-DD)</Text><Input value={to} editable={!busy} onChangeText={v=>{setTo(v);setPage(0);}}/></View></View>
 {!valid?<InlineNotice tone="warning" message="Enter valid dates in chronological order."/>:null}
 {error?<InlineNotice tone="error" message={error}/>:null}{message?<InlineNotice tone="success" message={message}/>:null}{loadError?<><InlineNotice tone="error" message={loadError}/><Button compact secondary label="Retry" onPress={()=>setRevision(v=>v+1)}/></>:null}
 {tab==="profit"?(valid&&!loadError?(data?<ProfitSummary data={data}/>:<LoadingNotice label="Calculating profit…"/>):null):<>
 <Text style={{color:C.muted}}>Record operating expenses such as rent, electricity and transportation. Do not enter product purchases again. Expenses are not yet linked to a cash register.</Text>
 <Button compact label="Add expense" disabled={busy||adding||voiding!==null} onPress={()=>{setAdding(true);setError("");setMessage("");}}/>
 {adding?<View style={{gap:7,padding:10,borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl}}>
 <Text style={{color:C.text}}>Expense date</Text><Input value={day} editable={!busy} onChangeText={setDay} placeholder="YYYY-MM-DD"/>
 <Text style={{color:C.text}}>Category</Text><FilterDropdown label="Category" value={category} options={["Rent","Utilities","Transportation","Supplies","Wages","Maintenance","Other"].map(v=>({label:v,value:v}))} onSelect={setCategory} disabled={busy}/>
 <Text style={{color:C.text}}>Description (optional)</Text><Input value={description} editable={!busy} onChangeText={setDescription}/>
 <Text style={{color:C.text}}>Amount (PHP)</Text><Input value={amount} editable={!busy} onChangeText={setAmount} keyboardType="decimal-pad"/>
 <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}><Button compact secondary label="Cancel" disabled={busy} onPress={()=>setAdding(false)}/><Button compact label="Save expense" busy={busy} disabled={busy} onPress={()=>void perform(()=>session.addExpense({day,category,description,amountCentavos:parseScaledInput(amount,100)}),"Expense saved. Select its date range to view it.")}/></View>
 </View>:null}
 {valid&&!loadError?(expenses?expenses.rows.length?expenses.rows.map(row=><View key={row.id} style={{gap:5,borderBottomWidth:1,borderColor:C.border,paddingVertical:8}}><View style={{flexDirection:"row",gap:8,justifyContent:"space-between"}}><Text style={{color:C.text,fontWeight:"800",flex:1}}>{row.category}{row.voided_at?" · Voided":""}</Text><Text style={{color:C.text,fontWeight:"800"}}>{money(row.amount_centavos)}</Text></View><Text style={{color:C.muted}}>{row.expense_day}{row.description?" · "+row.description:""}</Text>{row.voided_at?<Text style={{color:C.muted}}>Void reason: {row.void_reason}</Text>:voiding===row.id?<View style={{gap:6}}><Text style={{color:C.muted}}>Void this expense? It remains in history but is excluded from totals.</Text><Input value={reason} editable={!busy} onChangeText={setReason} placeholder="Reason for correction"/><View style={{flexDirection:"row",gap:6}}><Button compact secondary label="Cancel" disabled={busy} onPress={()=>setVoiding(null)}/><Button compact label="Confirm void" disabled={busy||!reason.trim()} busy={busy} onPress={()=>void perform(()=>session.voidExpense(row.id,reason),"Expense voided.")}/></View></View>:<View style={{alignItems:"flex-start"}}><Button compact secondary label="Void expense" disabled={busy||adding||voiding!==null} onPress={()=>{setVoiding(row.id);setReason("");}}/></View>}</View>):<Text style={{color:C.muted}}>No expenses in this period.</Text>:<LoadingNotice label="Loading expenses…"/>):null}
 {expenses?<View style={{flexDirection:"row",alignItems:"center",gap:8}}><Button compact secondary label="Previous" disabled={expenses.page===0||busy} onPress={()=>setPage(expenses.page-1)}/><Text style={{color:C.muted}}>{expenses.count?expenses.page*30+1:0}–{Math.min(expenses.count,(expenses.page+1)*30)} of {expenses.count}</Text><Button compact secondary label="Next" disabled={(expenses.page+1)*30>=expenses.count||busy} onPress={()=>setPage(expenses.page+1)}/></View>:null}
 </>}
 </ScrollView><View style={{flexDirection:"row",justifyContent:"flex-end"}}><Button compact secondary label="Close" disabled={busy} onPress={close}/></View>
 </View></View></Modal>;
}
