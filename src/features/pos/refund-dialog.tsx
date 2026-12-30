import {numberRule,validateField,type FieldRule} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import type {CheckoutSettlement} from "../../db/checkout-settlement";
import React,{useEffect,useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop,Input} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {formatStock,stockScale,stockLabel} from "../../domain/selling";
import {parseScaledInput} from "./quantity-input";
import {refundAmount} from "../../db/sale-refunds";
import type {RefundLine,RefundRequest,RefundReceipt} from "../../db/sale-refunds";
type Props={saleId:number;invoice:string;load:(id:number)=>Promise<RefundLine[]>;save:(request:RefundRequest)=>Promise<RefundReceipt>;onClose:()=>void;onSaved:(receipt:RefundReceipt)=>void;onExchange?:(settlement:CheckoutSettlement)=>void};
const money=(n:number)=>"₱"+(n/100).toFixed(2);
export function RefundDialog({saleId,invoice,load,save,onClose,onSaved,onExchange}:Props){
 const {colors:C}=useTheme(),lock=useRef(false),request=useRef<RefundRequest|null>(null);
 const [rows,setRows]=useState<RefundLine[]|null>(null),[selected,setSelected]=useState<Record<number,boolean>>({}),[quantities,setQuantities]=useState<Record<number,string>>({}),[reason,setReason]=useState(""),[review,setReview]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setRows(null);setError("");load(saleId).then(v=>{if(active)setRows(v);}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[saleId,load,attempt]);
 const [submitted,setSubmitted]=useState(false);
 const reasonRule:FieldRule={kind:"text",label:"Refund reason",required:true,maxLength:500};
 const lines=(rows??[]).filter(l=>!l.refunded&&Object.prototype.hasOwnProperty.call(selected,l.lineNo));
 let total=0,validQuantity=true;const quoted=new Map<number,{quantity:number;amount:number}>();
 try{for(const l of lines){const quantity=parseScaledInput(quantities[l.lineNo]??String(l.remainingUnits/stockScale(l.stockUnit)),stockScale(l.stockUnit));const amount=refundAmount(l.originalAmountCentavos,l.stockUnits,l.refundedUnits,quantity);if(amount<=0)throw Error("Return amount must be at least one centavo.");quoted.set(l.lineNo,{quantity,amount});total+=amount;if(!Number.isSafeInteger(total))throw Error("Refund total exceeds supported range.");}}catch{validQuantity=false;}

 function close(){if(!lock.current)onClose();}
 function edit(){request.current=null;setReview(false);setError("");}
 async function submit(){if(lock.current||!review||!lines.length||!validQuantity)return;lock.current=true;setBusy(true);setError("");
  try{
   const r=request.current??{saleId,requestId:"refund-"+saleId+"-"+Date.now()+"-"+Math.random().toString(36).slice(2),reason:reason.trim(),lines:lines.map(l=>({lineNo:l.lineNo,restock:selected[l.lineNo],quantity:quoted.get(l.lineNo)!.quantity}))};
   request.current=r;const receipt=await save(r);onSaved(receipt);
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{lock.current=false;setBusy(false);}
 }
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",backgroundColor:"#0009",padding:12}}><DialogBackdrop onClose={close}/><View style={{alignSelf:"center",width:"100%",maxWidth:700,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:8}}>
 <Text style={{color:C.text,fontSize:UI_TYPE.heading,fontWeight:"900"}}>Refund · {invoice}</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Select receipt lines and enter the quantity to return. Quantities use the original base inventory unit. Original sales remain unchanged. Restock only inspected, sellable goods. This records a refund; it does not transfer money.</Text>
 <ScrollView style={{flexShrink:1}} contentContainerStyle={{gap:8}} keyboardShouldPersistTaps="handled">
 {!rows?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{error?"Unable to load receipt.":"Loading receipt…"}</Text>:rows.map(l=>{const active=Object.prototype.hasOwnProperty.call(selected,l.lineNo);return <View key={l.lineNo} style={{padding:8,gap:5,borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{l.name} · {money(l.amountCentavos)}</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{l.optionLabel} · Original: {formatStock(l.stockUnits,l.stockUnit)} · Remaining: {formatStock(l.remainingUnits,l.stockUnit)}</Text>{active&&!l.refunded?<View style={{gap:4}}><Input rule={numberRule("Return quantity ("+stockLabel(l.stockUnit)+")",stockScale(l.stockUnit),{max:l.remainingUnits})} submitted={submitted} editable={!busy&&!review} value={quantities[l.lineNo]??String(l.remainingUnits/stockScale(l.stockUnit))} keyboardType={l.stockUnit==="piece"?"number-pad":"decimal-pad"} onChangeText={v=>{if(!review&&!lock.current)setQuantities(old=>({...old,[l.lineNo]:v}));}}/><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{quoted.has(l.lineNo)?"Refund: "+money(quoted.get(l.lineNo)!.amount):"Enter a valid quantity within the remaining balance."}</Text></View>:null}<View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}><Button compact secondary={!active} label={l.refunded?"Already refunded":active?"Selected":"Select line"} disabled={l.refunded||busy||review} onPress={()=>setSelected(old=>{const next={...old};if(active)delete next[l.lineNo];else next[l.lineNo]=false;return next;})}/>{active&&l.canRestock?<Button compact secondary={!selected[l.lineNo]} label={selected[l.lineNo]?"Restock selected":"Refund only"} disabled={busy||review} onPress={()=>setSelected(old=>({...old,[l.lineNo]:!old[l.lineNo]}))}/>:active?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Refund only · stock restoration unavailable</Text>:null}</View></View>;})}
 {rows?<><Input rule={reasonRule} submitted={submitted} editable={!busy&&!review} value={reason} onChangeText={v=>{if(!review&&!lock.current)setReason(v);}}/><Text style={{color:C.text,fontSize:UI_TYPE.emphasis,fontWeight:"900"}}>Refund total: {validQuantity?money(total):"—"}</Text>{review?<Text style={{fontSize:UI_TYPE.body,color:C.text}}>Confirm this refund and any selected stock restoration? This record cannot be edited.</Text>:null}</>:null}
 {error?<Text accessibilityRole="alert" style={{fontSize:UI_TYPE.body,color:C.red}}>{error}</Text>:null}</ScrollView>
 <View style={{flexDirection:"row",justifyContent:"flex-end",flexWrap:"wrap",gap:8}}><Button compact secondary label="Close" disabled={busy} onPress={close}/>{!rows&&error?<Button compact label="Retry" onPress={()=>setAttempt(v=>v+1)}/>:null}{rows&&!review?<Button compact label="Review refund" disabled={busy} onPress={()=>{setSubmitted(true);if(lines.length&&validQuantity&&!validateField(reason,reasonRule)){setReview(true);setError("");}else setError(!lines.length?"Select a receipt line.":"Check the refund quantities and reason.");}}/>:null}{review?<><Button compact secondary label="Back" disabled={busy} onPress={edit}/>{onExchange&&!request.current?<Button compact secondary label="Apply to exchange" disabled={busy||!validQuantity} onPress={()=>onExchange({kind:"exchange",expectedRefundCentavos:total,refund:{saleId,reason:reason.trim(),lines:lines.map(l=>({lineNo:l.lineNo,restock:selected[l.lineNo],quantity:quoted.get(l.lineNo)!.quantity}))}})}/>:null}<Button compact label={busy?"Recording…":"Record refund"} disabled={busy||!validQuantity} onPress={()=>void submit()}/></>:null}</View>
 </View></View></Modal>;
}
