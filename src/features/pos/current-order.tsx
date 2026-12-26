import {formatStock,stockLabel} from "../../domain/selling";
import {CartUndoNotice} from "./cart-undo-notice";
import {TOUCH_TARGET} from "../../theme/ui-metrics";
import React,{useEffect,useState} from "react";
import {Alert,Modal,Pressable,ScrollView,Text,View,useWindowDimensions} from "react-native";
import {Button,DialogBackdrop,Input,Panel} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {canonicalTotal,canIncreaseCanonicalLine,canonicalLineStep,type CanonicalCartLine} from "./canonical-cart";
import {parseScaledInput} from "./quantity-input";
const money=(n:number)=>"₱"+(n/100).toFixed(2);
const kg=(n:number)=>String(n/1000)+" kg";
function quantity(l:CanonicalCartLine){
 const o=l.product.options.find(v=>v.id===l.quote.optionId);
 if(l.mode==="value")return money(l.quote.inputUnits);
 if(l.quote.stockUnit==="gram")return l.quote.optionId==="sack"?String(l.quote.inputUnits/(o?.quantityScale??1000))+" sack(s)":kg(l.quote.stockUnits);
 if(l.quote.stockUnit!=="piece")return formatStock(l.quote.stockUnits,l.quote.stockUnit);
 return String(l.quote.inputUnits)+(o?.stockPerOption===1?" pcs":" × "+l.optionLabel);
}
type Props={cart:readonly CanonicalCartLine[];compact:boolean;panelWidth:number;frozen:boolean;busy:boolean;blocked:boolean;initializing:boolean;pendingTender:number|null;pendingTotal:number|null;tender:string;onTender:(v:string)=>void;onStep:(index:number,delta:-1|1,line:CanonicalCartLine)=>void;onRemove:(index:number,line:CanonicalCartLine)=>void;undoName:string|null;onUndo:()=>void;onPaymentOpen:()=>void;onDialogChange:(open:boolean)=>void;onClear:()=>void;onSubmit:()=>void;onCancelPending:()=>void;error:string};
export function CurrentOrder({cart,compact,panelWidth,frozen,busy,blocked,initializing,pendingTender,pendingTotal,tender,onTender,onStep,onRemove,undoName,onUndo,onPaymentOpen,onDialogChange,onClear,onSubmit,onCancelPending,error}:Props){
 const {colors:C}=useTheme(),{height}=useWindowDimensions();
 const [dialog,setDialog]=useState<"order"|"payment"|null>(null);
 useEffect(()=>{onDialogChange(dialog!==null);},[dialog,onDialogChange]);
 useEffect(()=>()=>onDialogChange(false),[onDialogChange]);
 const pending=pendingTender!==null,total=pendingTotal??canonicalTotal(cart),count=cart.length;
 const unknownTotal=pending&&pendingTotal===null&&!count;
 const totalLabel=unknownTotal?"Pending verification":money(total);
 useEffect(()=>{if(!busy&&!pending&&!count&&!undoName)setDialog(v=>v==="payment"?null:v);},[busy,pending,count,undoName]);
 function openPayment(){if(busy||blocked||initializing||(!count&&!pending))return;onPaymentOpen();if(!pending)onTender((total/100).toFixed(2));setDialog("payment");}
 function close(){if(!busy)setDialog(null);}
 let cash:number|null=null;try{cash=pendingTender??parseScaledInput(tender,100);}catch{}
 const paymentValid=!unknownTotal&&cash!==null&&cash>=total&&total>0;
 const totals=new Map<CanonicalCartLine["quote"]["stockUnit"],number>();for(const l of cart)if(!l.product.service)totals.set(l.quote.stockUnit,(totals.get(l.quote.stockUnit)??0)+l.quote.stockUnits);
 const serviceCount=cart.filter(l=>l.product.service).reduce((n,l)=>n+l.quote.inputUnits,0);
 const stockSummary=[...[...totals].map(([unit,n])=>formatStock(n,unit)),...(serviceCount?[serviceCount+" service"+(serviceCount===1?"":"s")]:[])].join(" · ");
 const amount=<View style={{gap:3,flexShrink:1}}><Text style={{color:C.muted,fontSize:13,fontWeight:"800"}}>AMOUNT DUE</Text><Text adjustsFontSizeToFit numberOfLines={1} style={{color:C.green,fontSize:compact?22:28,fontWeight:"900",fontVariant:["tabular-nums"]}}>{totalLabel}</Text></View>;
 const clear=()=>Alert.alert("Clear order?","Remove all items from this order?",[{text:"Keep order",style:"cancel"},{text:"Clear order",style:"destructive",onPress:onClear}]);
 function control(l:CanonicalCartLine,index:number,direction:-1|1){
  const disabled=frozen||!!cart[index]?.product.serialTracking||(direction===1&&!canIncreaseCanonicalLine(cart,index));
  return <Pressable accessibilityRole="button" accessibilityLabel={(direction===1?"Increase ":"Decrease ")+l.product.name+" by "+(l.mode==="value"?money(canonicalLineStep(l)):l.quote.stockUnit!=="piece"&&l.quote.optionId!=="sack"?"0.25 "+stockLabel(l.quote.stockUnit):"1")} accessibilityState={{disabled}} disabled={disabled} onPress={()=>onStep(index,direction,l)} style={({pressed})=>({width:TOUCH_TARGET,height:TOUCH_TARGET,borderRadius:C.radiusControl,borderWidth:1,borderColor:direction===1?C.greenMid:C.border,backgroundColor:direction===1?C.pale:C.white,alignItems:"center",justifyContent:"center",opacity:disabled?0.42:pressed?0.72:1})}><Text style={{color:direction===1?C.greenMid:C.text,fontWeight:"800",fontSize:22}}>{direction===1?"+":"−"}</Text></Pressable>;
 }
 const lines=<ScrollView style={{flex:1,minHeight:0}} contentContainerStyle={{gap:10,paddingBottom:12,flexGrow:1}} keyboardShouldPersistTaps="handled">
 {pending&&!count?<View style={{flex:1,justifyContent:"center",padding:16,gap:8}}><Text style={{color:C.text,fontWeight:"800",textAlign:"center"}}>Recovered order</Text><Text style={{color:C.muted,textAlign:"center"}}>Retry checkout to retrieve or finish the saved request.</Text></View>:!count?<View style={{flex:1,justifyContent:"center",alignItems:"center",padding:20,gap:6}}><Text style={{color:C.text,fontSize:15,fontWeight:"800"}}>Your order is empty</Text><Text style={{color:C.muted,textAlign:"center",fontSize:13}}>Select a product to start a sale.</Text></View>:cart.map((l,i)=>{
  const option=l.product.options.find(o=>o.id===l.quote.optionId),unit=l.quote.stockUnit==="gram"?(l.quote.optionId==="sack"?"sack":"kg"):l.quote.stockUnit!=="piece"?stockLabel(l.quote.stockUnit):option?.stockPerOption===1?"item":l.optionLabel.toLowerCase();
  return <View key={l.product.id+":"+l.quote.optionId+":"+l.mode+":"+i} style={{backgroundColor:C.surfaceAlt,borderWidth:1,borderColor:C.border,borderRadius:C.radiusCard,padding:10,gap:8}}>
   <View style={{flexDirection:"row",alignItems:"flex-start",gap:8}}>
    <View style={{flex:1,minWidth:0,gap:4}}><Text style={{color:C.text,fontSize:15,fontWeight:"800",lineHeight:21}}>{l.product.name}</Text><Text style={{color:C.muted,fontSize:13}}>{l.mode==="value"?"Peso value":l.optionLabel} · {money(l.quote.priceCentavos)} / {unit}</Text>{l.serials?.length?<Text style={{color:C.muted,fontSize:13}}>Serials: {l.serials.join(", ")}</Text>:null}{l.modifierLabel?<Text style={{color:C.muted,fontSize:13}}>{l.modifierLabel} · Add-ons {money(l.modifierExtraCentavos??0)}</Text>:null}{l.quote.stockUnit==="gram"&&l.quote.optionId==="sack"||l.mode==="value"||option&&option.stockPerOption>1&&l.quote.stockUnit==="piece"?<Text style={{color:C.muted,fontSize:13}}>Stock: {l.quote.stockUnit==="gram"?kg(l.quote.stockUnits):l.quote.stockUnits+" pcs"}</Text>:null}</View>
    <View style={{alignItems:"flex-end",gap:3,flexShrink:0}}><Text style={{color:C.muted,fontSize:13,fontWeight:"700"}}>LINE TOTAL</Text><Text style={{color:C.green,fontSize:19,fontWeight:"900",fontVariant:["tabular-nums"]}}>{money(l.quote.lineTotalCentavos)}</Text></View>
   </View>
   <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:8}}><View style={{flexDirection:"row",alignItems:"center",gap:8}}>{control(l,i,-1)}<Text style={{color:C.text,fontSize:15,fontWeight:"800",minWidth:42,textAlign:"center",fontVariant:["tabular-nums"]}}>{quantity(l)}</Text>{control(l,i,1)}</View><Pressable accessibilityRole="button" accessibilityLabel={"Remove "+l.product.name} disabled={frozen} onPress={()=>onRemove(i,l)} style={({pressed})=>({minHeight:TOUCH_TARGET,paddingHorizontal:10,backgroundColor:C.redBg,borderRadius:C.radiusControl,alignItems:"center",justifyContent:"center",opacity:frozen?0.45:pressed?0.75:1})}><Text style={{color:C.red,fontSize:13,fontWeight:"800"}}>Remove</Text></Pressable></View>
  </View>;
 })}
 </ScrollView>;
 const header=<View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}><View style={{flex:1,gap:3}}><Text style={{color:C.text,fontSize:18,fontWeight:"900"}}>Current order</Text><Text style={{color:C.muted,fontSize:13}}>{pending&&!count?"Unconfirmed checkout":count+" "+(count===1?"line item":"line items")+(count?" · "+stockSummary:"")}</Text></View><Button compact secondary label="Clear" disabled={frozen||!count} onPress={clear}/>{compact?<Button compact secondary label="Close" onPress={close}/>:null}</View>;
 const undoNotice=<CartUndoNotice name={undoName} onUndo={onUndo} disabled={frozen}/>;
 const footer=<View style={{gap:10,paddingTop:12,borderTopWidth:1,borderTopColor:C.border}}>{amount}<Button label={pending?"Retry checkout":"Proceed to checkout"} disabled={busy||blocked||initializing||(!count&&!pending)} onPress={openPayment}/></View>;
 return <>
 {compact?<Panel style={{flexShrink:0,padding:10,gap:8}}>{undoNotice}<View style={{flexDirection:"row",alignItems:"center",gap:10}}><View style={{flex:1,minWidth:0,gap:2}}><Text style={{color:C.muted,fontSize:13,fontWeight:"800"}}>CURRENT ORDER · {count} {count===1?"LINE":"LINES"}</Text><Text style={{color:C.green,fontSize:22,fontWeight:"900",fontVariant:["tabular-nums"]}}>{totalLabel}</Text></View><Button compact secondary label="View order" disabled={busy} onPress={()=>setDialog("order")}/><Button compact label={pending?"Retry":"Checkout"} disabled={busy||blocked||initializing||(!count&&!pending)} onPress={openPayment}/></View></Panel>:<Panel style={{width:panelWidth,flexShrink:0,minHeight:0,padding:12,gap:10}}>{header}{undoNotice}{lines}{footer}</Panel>}
 <Modal visible={dialog!==null} transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0009"}}><DialogBackdrop onClose={close}/>
 {dialog==="order"?<View style={{width:"100%",maxWidth:600,height:Math.min(650,Math.round(height*0.88)),alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal,padding:16,gap:12}}>{header}{undoNotice}{lines}{footer}</View>:dialog==="payment"?<View style={{width:"100%",maxWidth:520,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal,padding:16,gap:12}}><View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center"}}><Text style={{color:C.text,fontSize:20,fontWeight:"900"}}>Checkout</Text><Button compact secondary label="Close" disabled={busy} onPress={close}/></View><ScrollView style={{flexShrink:1}} contentContainerStyle={{gap:12,paddingBottom:4}} keyboardShouldPersistTaps="handled">
 <View style={{backgroundColor:C.pale,borderWidth:1,borderColor:C.border,borderRadius:C.radiusCard,padding:14}}>{amount}<Text style={{color:C.muted,fontSize:13,marginTop:4}}>{pending?"Recovered checkout":count+" "+(count===1?"line item":"line items")}</Text></View>
 {pending?<Text style={{color:C.text,fontWeight:"700"}}>Cash tendered: {money(pendingTender!)}</Text>:<View style={{gap:8}}><Text style={{color:C.text,fontWeight:"800"}}>Cash tendered (₱)</Text><Input value={tender} onChangeText={onTender} keyboardType="decimal-pad"/><View style={{flexDirection:"row",gap:6,flexWrap:"wrap"}}><Button compact secondary label="Exact cash" disabled={busy} onPress={()=>onTender((total/100).toFixed(2))}/>{[100,200,500,1000].filter(v=>v*100>=total).map(v=><Button key={v} compact secondary label={"₱"+v} disabled={busy} onPress={()=>onTender(String(v))}/>)}</View></View>}
 {unknownTotal?<Text style={{color:C.muted}}>The original amount and change will be confirmed when checkout is retried.</Text>:<View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",padding:12,borderRadius:C.radiusCard,backgroundColor:paymentValid?C.successBg:C.warningBg}}><Text style={{color:paymentValid?C.success:C.warning,fontWeight:"800"}}>{paymentValid?"Change":"Remaining payment"}</Text><Text style={{color:paymentValid?C.success:C.warning,fontWeight:"900",fontSize:20,fontVariant:["tabular-nums"]}}>{money(paymentValid?cash!-total:Math.max(0,total-(cash??0)))}</Text></View>}
 {error?<Text accessibilityRole="alert" style={{color:C.red}}>{error}</Text>:null}
 </ScrollView><Button label={busy?"Saving…":pending?"Retry checkout":"Complete sale · "+money(total)} disabled={busy||blocked||initializing||(!pending&&!paymentValid)} onPress={onSubmit}/>{pending?<Button compact secondary label="Cancel unconfirmed order" disabled={busy||blocked} onPress={onCancelPending}/>:null}</View>:null}
 </View></Modal>
 </>;
}
