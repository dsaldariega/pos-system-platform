import {numberRule} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import {PurchaseFields,emptyPurchaseFields,parsePurchaseFields} from "./purchase-fields";
import type {PurchaseInput,Supplier} from "../../db/purchasing";
import {stockScale,stockLabel} from "../../domain/selling";
import {DialogBackdrop} from "@/components/ui";
import React,{useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,Input} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {OperationalProduct} from "../../db/operational-catalog";
import {parseScaledInput} from "../pos/quantity-input";
type Kind="restock"|"adjustment"|"damage";
export function StockAdjustmentDialog({product,onSave,onClose,loadSuppliers}:{product:OperationalProduct;onSave:(kind:Kind,delta:number,reference:string,purchase?:PurchaseInput)=>Promise<void>;onClose:()=>void;loadSuppliers?:()=>Promise<Supplier[]>}){
 const {colors:C}=useTheme();
 const [kind,setKind]=useState<Kind>("restock"),[quantity,setQuantity]=useState(""),[reference,setReference]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [purchase,setPurchase]=useState(emptyPurchaseFields);
 const lock=useRef(false),scale=stockScale(product.stockUnit),unit=stockLabel(product.stockUnit);
 const [submitted,setSubmitted]=useState(false);
 async function save(){setSubmitted(true);if(lock.current)return;lock.current=true;setBusy(true);setError("");try{const qty=parseScaledInput(quantity,scale);if(!reference.trim())throw Error("Enter a reason or reference.");await onSave(kind,kind==="restock"?qty:-qty,reference.trim(),kind==="restock"&&loadSuppliers?parsePurchaseFields(purchase):undefined);onClose();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{lock.current=false;setBusy(false);}}
 return <Modal visible transparent animationType="fade" onRequestClose={()=>{if(!lock.current)onClose();}}><View style={{flex:1,justifyContent:"center",backgroundColor:"#0009",padding:12}}><DialogBackdrop onClose={()=>{if(!lock.current)onClose();}}/><View style={{width:"100%",maxWidth:480,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:8}}>
 <Text style={{color:C.text,fontWeight:"900",fontSize:UI_TYPE.emphasis}}>Adjust stock</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{product.name} · {product.stockQuantity/scale} {unit} available</Text>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8}}><View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>{([{id:"restock",label:"Restock"},{id:"adjustment",label:"Deduct"},{id:"damage",label:"Damage"}] as const).map(v=><Button key={v.id} compact label={v.label} disabled={busy} secondary={kind!==v.id} onPress={()=>setKind(v.id)}/>)}</View>
 <Input value={quantity} onChangeText={setQuantity} rule={numberRule("Quantity ("+unit+")",scale)} submitted={submitted}/><Input rule={{kind:"text",label:"Reason / reference",required:true}} submitted={submitted} value={reference} onChangeText={setReference} placeholder="Delivery, stock count, damage…"/>{kind==="restock"&&loadSuppliers?<PurchaseFields load={loadSuppliers} value={purchase} onChange={setPurchase} disabled={busy} submitted={submitted}/>:null}{error?<Text accessibilityRole="alert" style={{fontSize:UI_TYPE.body,color:C.red}}>{error}</Text>:null}</ScrollView>
 <View style={{flexDirection:"row",justifyContent:"flex-end",gap:8}}><Button compact secondary label="Cancel" disabled={busy} onPress={onClose}/><Button compact label={busy?"Saving…":"Record movement"} disabled={busy} onPress={()=>void save()}/></View></View></View></Modal>;
}
