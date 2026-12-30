import {numberRule,type FieldRule} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import React,{useEffect,useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop,Input} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {CanonicalSession} from "../../db/canonical-session";
import {parseScaledInput} from "./quantity-input";
import {sumCentavos} from "../../domain/selling";
type Session=Pick<CanonicalSession,"depositBalances"|"issueDeposit"|"returnDeposit">;
type Action={kind:"issue";request:Parameters<Session["issueDeposit"]>[0]}|{kind:"return";request:Parameters<Session["returnDeposit"]>[0]};
const money=(n:number)=>"₱"+(n/100).toFixed(2);
export function DepositDialog({session,onClose}:{session:Session;onClose:()=>void}){
 const {colors:C}=useTheme(),lock=useRef(false),pending=useRef<Action|null>(null);
 const [rows,setRows]=useState<Awaited<ReturnType<Session["depositBalances"]>>|null>(null),[label,setLabel]=useState(""),[price,setPrice]=useState(""),[quantity,setQuantity]=useState("1"),[selected,setSelected]=useState<number|null>(null),[busy,setBusy]=useState(false),[review,setReview]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setRows(null);session.depositBalances().then(v=>{if(active)setRows(v);}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[session,attempt]);
 const [submitted,setSubmitted]=useState(false);
 const target=rows?.find(r=>r.id===selected);
 const labelRule:FieldRule={kind:"text",label:"Container description",required:true,maxLength:120};
 const priceRule=numberRule("Deposit per container (₱)",100),qtyRule=numberRule("Quantity",1,{max:target?.remaining});let total=0,valid=false,liability:number|null=null;
 try{const q=parseScaledInput(quantity,1),p=target?target.unit_centavos:parseScaledInput(price,100);total=q*p;valid=Number.isSafeInteger(total)&&total>0&&(target?q<=target.remaining:!!label.trim()&&label.trim().length<=120);}catch{}
 try{if(rows)liability=sumCentavos(rows.map(r=>r.remaining*r.unit_centavos));}catch{}
 function close(){if(!lock.current)onClose();}
 async function save(){if(lock.current||!review||!valid)return;lock.current=true;setBusy(true);setError("");
  try{const requestId="deposit-"+Date.now()+"-"+Math.random().toString(36).slice(2),q=parseScaledInput(quantity,1);
   const action=pending.current??(target?{kind:"return" as const,request:{requestId,depositId:target.id,quantity:q}}:{kind:"issue" as const,request:{requestId,label:label.trim(),quantity:q,unitCentavos:parseScaledInput(price,100)}});pending.current=action;
   const receipt=action.kind==="issue"?await session.issueDeposit(action.request):await session.returnDeposit(action.request);
   pending.current=null;setReview(false);setSubmitted(false);setSelected(null);setQuantity("1");setLabel("");setPrice("");setNotice((action.kind==="issue"?"Deposit DP-":"Return DR-")+receipt.id+" recorded · "+money(receipt.totalCentavos));setAttempt(v=>v+1);
  }catch(e){setError(String(e));}finally{lock.current=false;setBusy(false);}
 }
 const edit=(fn:()=>void)=>{if(!lock.current&&!review)fn();};
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0009"}}><DialogBackdrop onClose={close}/><View style={{alignSelf:"center",width:"100%",maxWidth:700,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:8}}>
 <Text style={{color:C.text,fontSize:UI_TYPE.heading,fontWeight:"900"}}>Container deposits</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Record cash collected or refunded separately from sales. No electronic transfer or physical stock change occurs.</Text>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8}}>
 {notice?<Text style={{fontSize:UI_TYPE.body,color:C.success}}>{notice}</Text>:null}
 {!rows?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Loading deposit balances…</Text>:<>
 <Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Outstanding liability: {liability===null?"Unavailable":money(liability)}</Text><Button compact secondary label="New deposit" disabled={review||busy} onPress={()=>{setSelected(null);setQuantity("1");}}/>
 {rows.map(d=><View key={d.id} style={{padding:6,borderBottomWidth:1,borderBottomColor:C.border,gap:4}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>DP-{d.id} · {d.label}</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{d.remaining} of {d.quantity} outstanding · {money(d.unit_centavos)} each</Text>{d.remaining>0?<Button compact secondary={selected!==d.id} label={selected===d.id?"Selected":"Return containers"} disabled={review||busy} onPress={()=>{setSelected(d.id);setQuantity("1");}}/>:null}</View>)}
 <Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{target?"Return for DP-"+target.id:"Issue deposit"}</Text>
 {!target?<><Input rule={labelRule} submitted={submitted} editable={!busy&&!review} value={label} onChangeText={v=>edit(()=>setLabel(v))}/><Input rule={priceRule} submitted={submitted} editable={!busy&&!review} value={price} onChangeText={v=>edit(()=>setPrice(v))}/></>:null}
 <Input rule={qtyRule} submitted={submitted} editable={!busy&&!review} value={quantity} onChangeText={v=>edit(()=>setQuantity(v))}/>
 <Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{target?"Refund":"Collect"}: {valid?money(total):"—"}</Text>
 {review?<Text style={{fontSize:UI_TYPE.body,color:C.text}}>Confirm this record only after the corresponding cash has been exchanged.</Text>:null}</>}
 {error?<Text accessibilityRole="alert" style={{fontSize:UI_TYPE.body,color:C.red}}>{error}</Text>:null}
 </ScrollView><View style={{flexDirection:"row",justifyContent:"flex-end",gap:8}}><Button compact secondary label="Close" disabled={busy} onPress={close}/>{!rows&&error?<Button compact label="Retry load" onPress={()=>setAttempt(v=>v+1)}/>:null}{rows&&!review?<Button compact label="Review" disabled={busy} onPress={()=>{setSubmitted(true);if(valid){setReview(true);setError("");}else setError("Check the deposit values and remaining quantity.");}}/>:null}{review?<><Button compact secondary label="Back" disabled={busy||!!pending.current} onPress={()=>setReview(false)}/><Button compact label={busy?"Recording…":"Confirm record"} disabled={busy||!valid} onPress={()=>void save()}/></>:null}</View>
 </View></View></Modal>;
}
