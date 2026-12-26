import React,{useEffect,useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop,Input} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {formatStock} from "../../domain/selling";
import type {RefundLine,RefundRequest,RefundReceipt} from "../../db/sale-refunds";
type Props={saleId:number;invoice:string;load:(id:number)=>Promise<RefundLine[]>;save:(request:RefundRequest)=>Promise<RefundReceipt>;onClose:()=>void;onSaved:(receipt:RefundReceipt)=>void};
const money=(n:number)=>"₱"+(n/100).toFixed(2);
export function RefundDialog({saleId,invoice,load,save,onClose,onSaved}:Props){
 const {colors:C}=useTheme(),lock=useRef(false),request=useRef<RefundRequest|null>(null);
 const [rows,setRows]=useState<RefundLine[]|null>(null),[selected,setSelected]=useState<Record<number,boolean>>({}),[reason,setReason]=useState(""),[review,setReview]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setRows(null);setError("");load(saleId).then(v=>{if(active)setRows(v);}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[saleId,load,attempt]);
 const lines=(rows??[]).filter(l=>!l.refunded&&Object.prototype.hasOwnProperty.call(selected,l.lineNo)),total=lines.reduce((n,l)=>n+l.amountCentavos,0);
 function close(){if(!lock.current)onClose();}
 function edit(){request.current=null;setReview(false);setError("");}
 async function submit(){if(lock.current||!review||!lines.length)return;lock.current=true;setBusy(true);setError("");
  try{
   const r=request.current??{saleId,requestId:"refund-"+saleId+"-"+Date.now()+"-"+Math.random().toString(36).slice(2),reason:reason.trim(),lines:lines.map(l=>({lineNo:l.lineNo,restock:selected[l.lineNo]}))};
   request.current=r;const receipt=await save(r);onSaved(receipt);
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{lock.current=false;setBusy(false);}
 }
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",backgroundColor:"#0009",padding:12}}><DialogBackdrop onClose={close}/><View style={{alignSelf:"center",width:"100%",maxWidth:700,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:8}}>
 <Text style={{color:C.text,fontSize:20,fontWeight:"900"}}>Refund · {invoice}</Text><Text style={{color:C.muted}}>Select complete receipt lines. Original sales remain unchanged. Restock only inspected, sellable goods. This records a refund; it does not transfer money.</Text>
 <ScrollView style={{flexShrink:1}} contentContainerStyle={{gap:8}} keyboardShouldPersistTaps="handled">
 {!rows?<Text style={{color:C.muted}}>{error?"Unable to load receipt.":"Loading receipt…"}</Text>:rows.map(l=>{const active=Object.prototype.hasOwnProperty.call(selected,l.lineNo);return <View key={l.lineNo} style={{padding:8,gap:5,borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl}}><Text style={{color:C.text,fontWeight:"800"}}>{l.name} · {money(l.amountCentavos)}</Text><Text style={{color:C.muted}}>{l.optionLabel} · {formatStock(l.stockUnits,l.stockUnit)}</Text><View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}><Button compact secondary={!active} label={l.refunded?"Already refunded":active?"Selected":"Select line"} disabled={l.refunded||busy||review} onPress={()=>setSelected(old=>{const next={...old};if(active)delete next[l.lineNo];else next[l.lineNo]=false;return next;})}/>{active&&l.canRestock?<Button compact secondary={!selected[l.lineNo]} label={selected[l.lineNo]?"Restock selected":"Refund only"} disabled={busy||review} onPress={()=>setSelected(old=>({...old,[l.lineNo]:!old[l.lineNo]}))}/>:active?<Text style={{color:C.muted}}>Refund only · stock restoration unavailable</Text>:null}</View></View>;})}
 {rows?<><Text style={{color:C.text,fontWeight:"700"}}>Refund reason</Text><Input value={reason} onChangeText={v=>{if(!review&&!lock.current)setReason(v);}}/><Text style={{color:C.text,fontSize:18,fontWeight:"900"}}>Refund total: {money(total)}</Text>{review?<Text style={{color:C.text}}>Confirm this refund and any selected stock restoration? This record cannot be edited.</Text>:null}</>:null}
 {error?<Text accessibilityRole="alert" style={{color:C.red}}>{error}</Text>:null}</ScrollView>
 <View style={{flexDirection:"row",justifyContent:"flex-end",flexWrap:"wrap",gap:8}}><Button compact secondary label="Close" disabled={busy} onPress={close}/>{!rows&&error?<Button compact label="Retry" onPress={()=>setAttempt(v=>v+1)}/>:null}{rows&&!review?<Button compact label="Review refund" disabled={!lines.length||!reason.trim()||reason.trim().length>500} onPress={()=>{setReview(true);setError("");}}/>:null}{review?<><Button compact secondary label="Back" disabled={busy} onPress={edit}/><Button compact label={busy?"Recording…":"Record refund"} disabled={busy} onPress={()=>void submit()}/></>:null}</View>
 </View></View></Modal>;
}
