import {numberRule,type FieldRule} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import {PurchaseFields,emptyPurchaseFields,parsePurchaseFields} from "./purchase-fields";
import type {PurchaseInput,Supplier} from "../../db/purchasing";
import {stockScale,stockLabel} from "../../domain/selling";
import React,{useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop,Input} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {sellableStock,type OperationalProduct} from "../../db/operational-catalog";
import {expiryAlertLabel} from "./expiry-status";
import {parseScaledInput} from "../pos/quantity-input";
import {validDateKey} from "../pos/report-period";
export type BatchAction={kind:"enable"}|{kind:"receive";quantity:number;batchNumber:string;expiryDate:string|null;reference:string;purchase?:PurchaseInput}|{kind:"deduct"|"damage";lotId:number;quantity:number;reference:string};
export function BatchStockDialog({product,onSave,onClose,loadSuppliers}:{product:OperationalProduct;onSave:(a:BatchAction)=>Promise<void>;onClose:()=>void;loadSuppliers?:()=>Promise<Supplier[]>}){
 const {colors:C}=useTheme(),lock=useRef(false);
 const [mode,setMode]=useState<"receive"|"deduct"|"damage">("receive"),[lotId,setLotId]=useState<number|null>(null),[batch,setBatch]=useState(""),[expiry,setExpiry]=useState(""),[qty,setQty]=useState(""),[reference,setReference]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [purchase,setPurchase]=useState(emptyPurchaseFields),[submitted,setSubmitted]=useState(false);
 const scale=stockScale(product.stockUnit),unit=stockLabel(product.stockUnit),format=(q:number)=>q/scale+" "+unit,tracked=product.lots!==undefined;
 function close(){if(!lock.current)onClose();}
 async function save(){
  setSubmitted(true);if(lock.current)return;lock.current=true;setBusy(true);setError("");
  try{
   let action:BatchAction;
   if(!tracked)action={kind:"enable"};
   else{
    const quantity=parseScaledInput(qty,scale);
    if(!reference.trim())throw Error("Enter a reason or delivery reference.");
    if(mode==="receive"){if(!batch.trim())throw Error("Enter a batch number.");if(expiry.trim()&&!validDateKey(expiry.trim()))throw Error("Expiry must be a valid YYYY-MM-DD date.");action={kind:"receive",quantity,batchNumber:batch.trim(),expiryDate:expiry.trim()||null,reference:reference.trim(),purchase:loadSuppliers?parsePurchaseFields(purchase):undefined};}
    else{const lot=product.lots?.find(l=>l.id===lotId);if(!lot||quantity>lot.quantity)throw Error("Choose a batch with enough stock.");action={kind:mode,lotId:lot.id,quantity,reference:reference.trim()};}
   }
   await onSave(action);onClose();
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{lock.current=false;setBusy(false);}
 }
 const field=(rule:FieldRule,value:string,onChangeText:(v:string)=>void)=><Input rule={rule} submitted={submitted} editable={!busy} value={value} onChangeText={v=>{if(!lock.current)onChangeText(v);}}/>;
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",backgroundColor:"#0009",padding:12}}><DialogBackdrop onClose={close}/><View style={{width:"100%",maxWidth:660,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:8}}>
 <Text accessibilityRole="header" style={{color:C.text,fontSize:UI_TYPE.heading,fontWeight:"900"}}>Batch inventory</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{product.name} · Physical: {format(product.stockQuantity)} · Sellable: {format(sellableStock(product))}</Text>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8}}>
 {!tracked?<Text style={{fontSize:UI_TYPE.body,color:C.text}}>Enable independent batches for this SKU. Existing stock becomes an unassigned lot with unknown expiry. Future stock changes must use batch management. Checkout uses earliest eligible expiry first. Expired lots cannot be sold. This cannot currently be disabled.</Text>:<>
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>{([{id:"receive",label:"Receive batch"},{id:"deduct",label:"Deduct"},{id:"damage",label:"Damage / expiry"}] as const).map(v=><Button key={v.id} compact secondary={mode!==v.id} disabled={busy} label={v.label} onPress={()=>{setMode(v.id);setLotId(null);setError("");}}/>)}</View>
 <Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Current batches</Text>
 {product.lots?.length?product.lots.map(l=><View key={l.id} style={{padding:8,gap:4,borderWidth:1,borderColor:lotId===l.id?C.greenMid:C.border,borderRadius:C.radiusControl}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{l.batch_number??"Unassigned existing stock"} · {format(l.quantity)}</Text><Text style={{fontSize:UI_TYPE.body,color:expiryAlertLabel(l.expiry_date)==="Expired"?C.red:C.muted}}>{l.expiry_date??"Unknown expiry"}{expiryAlertLabel(l.expiry_date)?" · "+expiryAlertLabel(l.expiry_date):""}</Text>{mode!=="receive"&&l.quantity>0?<Button compact secondary={lotId!==l.id} label={lotId===l.id?"Selected":"Select batch"} disabled={busy} onPress={()=>setLotId(l.id)}/>:null}</View>):<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>No batches received yet.</Text>}
 {mode==="receive"?<>{field({kind:"identifier",label:"Batch number",required:true},batch,setBatch)}{field({kind:"date",label:"Expiry YYYY-MM-DD (optional)",trim:true},expiry,setExpiry)}</>:null}
 {field(numberRule("Quantity ("+unit+")",scale,{max:mode==="receive"?undefined:product.lots?.find(l=>l.id===lotId)?.quantity}),qty,setQty)}{field({kind:"text",label:"Reason / reference",required:true},reference,setReference)}{mode==="receive"&&loadSuppliers?<PurchaseFields load={loadSuppliers} value={purchase} onChange={setPurchase} disabled={busy} submitted={submitted}/>:null}
 </>}
 {error?<Text accessibilityRole="alert" style={{fontSize:UI_TYPE.body,color:C.red}}>{error}</Text>:null}</ScrollView>
 <View style={{flexDirection:"row",justifyContent:"flex-end",gap:8}}><Button compact secondary label="Close" disabled={busy} onPress={close}/><Button compact label={busy?"Saving...":tracked?"Record batch movement":"Enable batch tracking"} disabled={busy||tracked&&mode!=="receive"&&lotId===null} onPress={()=>void save()}/></View>
 </View></View></Modal>;
}
