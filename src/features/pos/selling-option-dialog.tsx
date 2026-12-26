import {formatStock} from "../../domain/selling";
import {DialogBackdrop} from "@/components/ui";
import React,{useState,useRef} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,Input} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {OperationalProduct} from "../../db/operational-catalog";
import type {CanonicalCartLine} from "./canonical-cart";
import {appendCanonicalLine,addCanonicalPieces,remainingCanonicalStock} from "./canonical-cart";
import {parseScaledInput} from "./quantity-input";
export function SellingOptionDialog({product,cart,onAdd,onClose}:{product:OperationalProduct;cart:readonly CanonicalCartLine[];onAdd:(next:CanonicalCartLine[])=>void;onClose:()=>void}){
 const {colors:C}=useTheme();const added=useRef(false);
 const [optionId,setOptionId]=useState(product.options[0]?.id??"");
 const [mode,setMode]=useState<"quantity"|"value">("quantity");
 const [input,setInput]=useState("1");
 const [error,setError]=useState("");
 const option=product.options.find(o=>o.id===optionId);
 const available=remainingCanonicalStock(cart,product);
 function add(){if(added.current)return;added.current=true;try{if(!option)throw Error("Choose a selling option.");const quantity=parseScaledInput(input,mode==="value"?100:option.quantityScale);const next=mode==="quantity"&&option.stockUnit==="piece"?addCanonicalPieces(cart,product,option.id,quantity):appendCanonicalLine(cart,product,option.id,quantity,mode);onAdd(next);onClose();}catch(e){added.current=false;setError(e instanceof Error?e.message:String(e));}}
 return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
 <View style={{flex:1,backgroundColor:"#0009",justifyContent:"center",padding:12}}><DialogBackdrop onClose={onClose}/>
 <View style={{alignSelf:"center",width:"100%",maxWidth:480,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:12,gap:8}}>
 <Text style={{fontSize:18,fontWeight:"800",color:C.text}}>{product.name}</Text>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8}}>
 <Text style={{color:C.muted}}>Available: {formatStock(available,product.stockUnit)}</Text>
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>{product.options.map(o=><Button key={o.id} compact label={o.label+(o.stockUnit==="piece"&&o.stockPerOption>1?" ("+o.stockPerOption+" pcs)":"")+" · ₱"+(o.priceCentavos/100).toFixed(2)} secondary={o.id!==optionId||mode==="value"} onPress={()=>{setOptionId(o.id);setMode("quantity");setInput("1");setError("");}}/>)}{product.allowValueSale&&product.options.some(o=>o.id==="kilo")?<Button compact label="Peso value" secondary={mode!=="value"} onPress={()=>{setOptionId("kilo");setMode("value");setInput("100");setError("");}}/>:null}</View>
 <Text style={{color:C.text}}>{mode==="value"?"Amount (₱)":option?.label+" quantity"}</Text>
 <Input value={input} onChangeText={v=>{setInput(v);setError("");}} keyboardType={mode==="quantity"&&option?.quantityScale===1?"number-pad":"decimal-pad"}/>
 {error?<Text accessibilityRole="alert" style={{color:C.red}}>{error}</Text>:null}
 </ScrollView>
 <View style={{flexDirection:"row",justifyContent:"flex-end",gap:8}}><Button secondary compact label="Cancel" onPress={onClose}/><Button compact label="Add to order" disabled={!option||available<=0} onPress={add}/></View>
 </View></View></Modal>;
}
