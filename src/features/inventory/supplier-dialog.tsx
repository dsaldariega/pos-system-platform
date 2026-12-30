import {validateField,type FieldRule} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import {formatPhilippineDateTime} from "../pos/report-period";
import React,{useEffect,useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop,FilterDropdown,Input,InlineNotice,LoadingNotice} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {CanonicalSession} from "../../db/canonical-session";
import type {Supplier,SupplierDraft} from "../../db/purchasing";
import {formatStock,stockScale,stockLabel} from "../../domain/selling";
const blank=():SupplierDraft=>({name:"",contact:"",notes:""});
const money=(n:number)=>"₱"+(n/100).toFixed(2);
export function SupplierDialog({session,onClose}:{session:CanonicalSession;onClose:()=>void}){
 const {colors:C}=useTheme(),lock=useRef(false);
 const [rows,setRows]=useState<Supplier[]|null>(null),[history,setHistory]=useState<Awaited<ReturnType<CanonicalSession["purchases"]>>|null>(null),[filter,setFilter]=useState("all"),[page,setPage]=useState(0),[revision,setRevision]=useState(0);
 const [editing,setEditing]=useState<number|null|undefined>(undefined),[draft,setDraft]=useState<SupplierDraft>(blank),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[loadError,setLoadError]=useState(""),[search,setSearch]=useState("");
 const [submitted,setSubmitted]=useState(false);
 const supplierRule=(k:keyof SupplierDraft):FieldRule=>({kind:"text",label:k==="name"?"Supplier name":k==="contact"?"Contact details (optional)":"Notes (optional)",required:k==="name",maxLength:k==="name"?160:k==="contact"?240:1000});
 const [tab,setTab]=useState<"suppliers"|"history">("suppliers");
 useEffect(()=>{let live=true;setLoadError("");setRows(null);session.suppliers().then(v=>{if(live)setRows(v);}).catch(e=>{if(live)setLoadError(String(e));});return()=>{live=false;};},[session,revision]);
 useEffect(()=>{if(tab!=="history")return;let live=true;setHistory(null);setLoadError("");session.purchases(filter==="all"?null:Number(filter),page).then(v=>{if(live)setHistory(v);}).catch(e=>{if(live)setLoadError(String(e));});return()=>{live=false;};},[session,filter,page,revision,tab]);
 function close(){if(!lock.current)onClose();}
 function edit(s:Supplier|null){setSubmitted(false);setEditing(s?.id??null);setDraft(s?{name:s.name,contact:s.contact,notes:s.notes}:blank());setError("");setMessage("");}
 async function perform(fn:()=>Promise<unknown>,success:string){if(lock.current)return;lock.current=true;setBusy(true);setError("");setMessage("");try{await fn();setEditing(undefined);setDraft(blank());setMessage(success);setRevision(v=>v+1);}catch(e){setError(e instanceof Error?e.message:String(e));}finally{lock.current=false;setBusy(false);}}
 const visible=(rows??[]).filter(s=>(s.name+" "+s.contact).toLowerCase().includes(search.trim().toLowerCase()));
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0009"}}><DialogBackdrop onClose={close}/><View style={{alignSelf:"center",width:"100%",maxWidth:780,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:10}}>
 <Text accessibilityRole="header" style={{color:C.text,fontSize:UI_TYPE.heading,fontWeight:"900"}}>Suppliers & purchases</Text>
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}><Button compact secondary={tab!=="suppliers"} label="Suppliers" disabled={busy} onPress={()=>{setTab("suppliers");setEditing(undefined);}}/><Button compact secondary={tab!=="history"} label="Purchase history" disabled={busy} onPress={()=>{setTab("history");setEditing(undefined);}}/></View>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:9}}>
 {error?<InlineNotice tone="error" message={error}/>:null}{message?<InlineNotice tone="success" message={message}/>:null}
 {loadError?<><InlineNotice tone="error" message={loadError}/><Button compact secondary label="Retry" disabled={busy} onPress={()=>setRevision(v=>v+1)}/></>:null}
 {tab==="suppliers"?<>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Optional supplier directory. Archive unused suppliers to preserve their previous purchase history.</Text>
 <View style={{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:8}}><View style={{flex:1,minWidth:160}}><Input inputKind="search" value={search} onChangeText={setSearch} placeholder="Search suppliers…"/></View><Button compact label="Add supplier" disabled={busy} onPress={()=>edit(null)}/></View>
 {editing!==undefined?<View style={{gap:8,padding:12,borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl}}>
 <Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{editing===null?"New supplier":"Edit supplier"}</Text>
 {(["name","contact","notes"] as const).map(k=><View key={k} style={{gap:4}}><Input rule={supplierRule(k)} submitted={submitted} value={draft[k]} editable={!busy} multiline={k==="notes"} onChangeText={v=>setDraft(d=>({...d,[k]:v}))}/></View>)}
 <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}><Button compact secondary label="Cancel" disabled={busy} onPress={()=>setEditing(undefined)}/><Button compact label="Save supplier" busy={busy} disabled={busy} onPress={()=>{setSubmitted(true);if((["name","contact","notes"] as const).some(k=>validateField(draft[k],supplierRule(k))))return;void perform(()=>session.inventory.saveSupplier(session.businessId,editing,draft),"Supplier saved.");}}/></View></View>:null}
 {rows===null&&!loadError?<LoadingNotice label="Loading suppliers…"/>:rows!==null&&!visible.length?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>No matching suppliers. Add a supplier to get started.</Text>:visible.map(s=><View key={s.id} style={{gap:6,borderBottomWidth:1,borderBottomColor:C.border,paddingVertical:9}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{s.name}{s.archived?" · Archived":""}</Text>{s.contact?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{s.contact}</Text>:null}{s.notes?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{s.notes}</Text>:null}<View style={{flexDirection:"row",gap:6,flexWrap:"wrap"}}><Button compact secondary label="Edit" disabled={busy} onPress={()=>edit(s)}/><Button compact secondary label={s.archived?"Reactivate":"Archive"} disabled={busy} onPress={()=>void perform(()=>session.inventory.archiveSupplier(session.businessId,s.id,!s.archived),s.archived?"Supplier reactivated.":"Supplier archived.")}/><Button compact secondary label="Purchases" disabled={busy} onPress={()=>{setFilter(String(s.id));setPage(0);setTab("history");}}/></View></View>)}
 </>:<>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Recorded receiving costs only. Missing costs remain unknown; this is not an expense or profit report.</Text>
 <FilterDropdown label="Supplier" value={filter} options={[{label:"All suppliers and unassigned",value:"all"},...(rows??[]).map(s=>({label:s.name+(s.archived?" (archived)":""),value:String(s.id)}))]} onSelect={v=>{setFilter(v);setPage(0);}} disabled={rows===null}/>
 {history===null&&!loadError?<LoadingNotice label="Loading purchases…"/>:history&&!history.rows.length?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>No recorded purchases. Enter optional purchase details when receiving stock.</Text>:history?.rows.map(p=><View key={p.movement_id} style={{gap:4,borderBottomWidth:1,borderBottomColor:C.border,paddingVertical:8}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{p.product_name} · {formatStock(p.quantity,p.stock_unit)}</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{p.supplier_name??"No supplier"} · {formatPhilippineDateTime(p.created_at)} · {p.reference}</Text><Text style={{fontSize:UI_TYPE.body,color:C.text}}>{p.total_centavos===null?"Purchase cost unknown":"Total cost: "+money(p.total_centavos)+" · Approx. "+money(Math.round(p.total_centavos/(p.quantity/stockScale(p.stock_unit))))+" / "+stockLabel(p.stock_unit)}</Text></View>)}
 {history?<View style={{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:8}}><Button compact secondary label="Previous" disabled={history.page===0} onPress={()=>setPage(history.page-1)}/><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{history.count?history.page*30+1:0}–{Math.min(history.count,(history.page+1)*30)} of {history.count}</Text><Button compact secondary label="Next" disabled={(history.page+1)*30>=history.count} onPress={()=>setPage(history.page+1)}/></View>:null}
 </>}
 </ScrollView><View style={{flexDirection:"row",justifyContent:"flex-end"}}><Button compact secondary label="Close" disabled={busy} onPress={close}/></View>
 </View></View></Modal>;
}
