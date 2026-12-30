import {numberRule,validateField} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import {quotePreparedModifiers,type ModifierSelection} from "../../domain/preparation";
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
 const [error,setError]=useState(""),[submitted,setSubmitted]=useState(false);
 const [serialSearch,setSerialSearch]=useState(""),[serials,setSerials]=useState<string[]>([]);
 const reserved=new Set(cart.filter(l=>l.product.id===product.id).flatMap(l=>l.serials??[]));
 const availableSerials=(product.serialTracking?.available??[]).filter(v=>!reserved.has(v));
 const [choices,setChoices]=useState<Record<string,string[]>>({});
 const groups=product.modifiers??[];
 const selections:ModifierSelection[]=groups.map(g=>({groupId:g.id,choiceIds:choices[g.id]??[]}));
 function toggle(groupId:string,id:string,max:number){setChoices(old=>{const list=old[groupId]??[];return {...old,[groupId]:list.includes(id)?list.filter(x=>x!==id):max===1?[id]:list.length<max?[...list,id]:list};});setError("");}
 const option=product.options.find(o=>o.id===optionId);
 const available=remainingCanonicalStock(cart,product);
 const quantityRule=numberRule(mode==="value"?"Amount (₱)":(option?.label??"Item")+" quantity",mode==="value"?100:option?.quantityScale??1);
 let preview:number|null=null;try{if(groups.length)preview=quotePreparedModifiers(groups,selections,product.id,parseScaledInput(input,1)).extraCentavos;}catch{}
 function add(){setSubmitted(true);if(added.current)return;const issue=validateField(input,quantityRule);if(issue){setError(issue);return;}added.current=true;try{if(!option)throw Error("Choose a selling option.");const quantity=parseScaledInput(input,mode==="value"?100:option.quantityScale);const next=mode==="quantity"&&option.stockUnit==="piece"&&!groups.length&&!product.madeToOrder&&!product.serialTracking?addCanonicalPieces(cart,product,option.id,quantity):appendCanonicalLine(cart,product,option.id,quantity,mode,selections,serials);onAdd(next);onClose();}catch(e){added.current=false;setError(e instanceof Error?e.message:String(e));}}
 return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
 <View style={{flex:1,backgroundColor:"#0009",justifyContent:"center",padding:12}}><DialogBackdrop onClose={onClose}/>
 <View style={{alignSelf:"center",width:"100%",maxWidth:620,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:18,gap:12}}>
 <Text style={{fontSize:UI_TYPE.heading,fontWeight:"800",color:C.text}}>{product.name}</Text>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:12,paddingBottom:4}}>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{product.madeToOrder?"Can prepare: ":"Available: "}{formatStock(available,product.stockUnit)}</Text>
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>{product.options.map(o=><Button key={o.id} compact label={o.label+(o.stockUnit==="piece"&&o.stockPerOption>1?" ("+o.stockPerOption+" pcs)":"")+" · ₱"+(o.priceCentavos/100).toFixed(2)} secondary={o.id!==optionId||mode==="value"} onPress={()=>{setOptionId(o.id);setMode("quantity");setInput("1");setSubmitted(false);setError("");}}/>)}{product.allowValueSale&&product.options.some(o=>o.id==="kilo")?<Button compact label="Peso value" secondary={mode!=="value"} onPress={()=>{setOptionId("kilo");setMode("value");setInput("100");setSubmitted(false);setError("");}}/>:null}</View>
 
 {product.serialTracking?<><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Select serials · {serials.length} selected</Text><Input inputKind="search" value={serialSearch} onChangeText={setSerialSearch} placeholder="Search available serials"/><View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>{availableSerials.filter(v=>v.includes(serialSearch.trim().toUpperCase())||serials.includes(v)).slice(0,100).map(v=><Button key={v} compact secondary={!serials.includes(v)} label={v} onPress={()=>{const next=serials.includes(v)?serials.filter(x=>x!==v):[...serials,v];setSerials(next);setInput(String(next.length));setError("");}}/>)}</View><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Warranty: {product.serialTracking.warrantyDays} days</Text></>:<Input value={input} onChangeText={v=>{setInput(v);setError("");}} rule={quantityRule} submitted={submitted}/>}
 {groups.map(g=><View key={g.id} style={{gap:6,paddingVertical:6,borderTopWidth:1,borderTopColor:C.border}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{g.label} · Choose {g.min}–{g.max}</Text><View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>{g.choices.map(ch=><Button key={ch.id} compact secondary={!(choices[g.id]??[]).includes(ch.id)} label={ch.label+(ch.priceCentavos?" +₱"+(ch.priceCentavos/100).toFixed(2):"")} onPress={()=>toggle(g.id,ch.id,g.max)}/>)}</View></View>)}{groups.length?<Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{preview===null?"Complete required choices":"Add-ons: ₱"+(preview/100).toFixed(2)}</Text>:null}
 {error?<Text accessibilityRole="alert" style={{fontSize:UI_TYPE.body,color:C.red}}>{error}</Text>:null}
 </ScrollView>
 <View style={{flexDirection:"row",justifyContent:"flex-end",gap:8}}><Button secondary compact label="Cancel" onPress={onClose}/><Button compact label="Add to order" disabled={!option||available<=0||!!product.serialTracking&&!serials.length} onPress={add}/></View>
 </View></View></Modal>;
}
