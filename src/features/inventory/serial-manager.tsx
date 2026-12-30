import {parseSerialText,identifierError} from "./identifier-input";
import {numberRule,parseRequiredNumericInput,validateField,type FieldRule} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import {PurchaseFields,emptyPurchaseFields,parsePurchaseFields} from "./purchase-fields";
import React,{useEffect,useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop,Input} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {CanonicalSession} from "../../db/canonical-session";
import type {OperationalProduct} from "../../db/operational-catalog";
import type {SerialTables} from "../../db/serial-inventory";
import {localDateKey} from "../pos/report-period";
export function SerialManager({session,product,onClose,onSaved}:{session:CanonicalSession;product?:OperationalProduct;onClose:()=>void;onSaved:()=>Promise<void>}){
 const {colors:C}=useTheme(),lock=useRef(false);
 const [records,setRecords]=useState<SerialTables|null>(null),[query,setQuery]=useState(""),[input,setInput]=useState(""),[days,setDays]=useState("365"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setRecords(null);setError("");session.serialRecords().then(v=>{if(active)setRecords(v);}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[session,attempt]);
 const rows=records?.units.filter(u=>(!product||u.product_id===product.id)&&String(u.serial).includes(query.trim().toUpperCase()))??[];
 const [purchase,setPurchase]=useState(emptyPurchaseFields),[submitted,setSubmitted]=useState(false),[claimSubmitted,setClaimSubmitted]=useState(false),[serialTouched,setSerialTouched]=useState(false);
 const serialPolicy={required:!!product?.serialTracking,expected:product&&!product.serialTracking?product.stockQuantity:undefined};
 const serialError=product?identifierError(()=>parseSerialText(input,serialPolicy)):undefined;
 const today=localDateKey(new Date());
 const [claims,setClaims]=useState<Awaited<ReturnType<CanonicalSession["warrantyClaims"]>>>([]),[claim,setClaim]=useState<{productId:number;serial:string}|null>(null),[replacement,setReplacement]=useState(""),[reason,setReason]=useState("");
 const claimRequest=useRef<string|null>(null);
 const replacementRule:FieldRule={kind:"identifier",label:"Available replacement serial",required:true,maxLength:120,pattern:/^[^\r\n\t]+$/};
 const reasonRule:FieldRule={kind:"text",label:"Reason for replacement",required:true,maxLength:500};
 useEffect(()=>{let active=true;session.warrantyClaims().then(v=>{if(active)setClaims(v);}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[session,attempt]);
 const replaced=(p:unknown,s:unknown)=>claims.some(c=>c.product_id===p&&c.replacement_serial===s);
 async function confirmClaim(){setClaimSubmitted(true);if(!claim||lock.current||validateField(replacement,replacementRule)||validateField(reason,reasonRule))return;lock.current=true;setBusy(true);setError("");try{claimRequest.current??="warranty-"+Date.now()+"-"+Math.random().toString(36).slice(2);await session.replaceWarranty({requestId:claimRequest.current,productId:claim.productId,originalSerial:claim.serial,replacementSerial:replacement,reason});setClaim(null);claimRequest.current=null;setReplacement("");setReason("");setAttempt(v=>v+1);await onSaved();}catch(e){setError(String(e));}finally{lock.current=false;setBusy(false);}}
 function close(){if(!lock.current)onClose();}
 async function save(){setSubmitted(true);if(!product||lock.current||!records)return;lock.current=true;setBusy(true);setError("");
  try{const values=parseSerialText(input,serialPolicy);
   if(product.serialTracking)await session.inventory.receiveSerials(session.businessId,product.id,values,parsePurchaseFields(purchase));
   else{await session.inventory.enrollSerials(session.businessId,product.id,values,parseRequiredNumericInput(days,{scale:1,allowZero:true,max:3650}));}
  }catch(e){setError(String(e));lock.current=false;setBusy(false);return;}
  try{await onSaved();}finally{lock.current=false;setBusy(false);onClose();}
 }
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0009"}}><DialogBackdrop onClose={close}/><View style={{alignSelf:"center",width:"100%",maxWidth:700,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:8}}>
 <Text style={{color:C.text,fontSize:UI_TYPE.heading,fontWeight:"900"}}>{product?"Serial inventory · "+product.name:"Serial and warranty lookup"}</Text>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8}}>
 {!records?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{error?"Unable to load serial records.":"Loading serials…"}</Text>:<>
 {product?<><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{product.serialTracking?"Receive new units by entering their serial numbers.":"Enroll exactly "+product.stockQuantity+" existing pieces. Tracking cannot currently be disabled."}</Text><Input inputKind="identifier" label="Serial numbers" required={!!product.serialTracking||product.stockQuantity>0} error={submitted||serialTouched?serialError:undefined} onBlur={()=>setSerialTouched(true)} editable={!busy} value={input} placeholder="Serial numbers, separated by commas" onChangeText={v=>{if(!lock.current)setInput(v);}}/>{!product.serialTracking?<><Input rule={numberRule("Warranty days (0 = none)",1,{allowZero:true,max:3650})} submitted={submitted} value={days} onChangeText={v=>{if(!lock.current)setDays(v);}}/></>:<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Warranty: {product.serialTracking.warrantyDays} days</Text>}{product.serialTracking?<PurchaseFields load={session.suppliers} value={purchase} onChange={setPurchase} disabled={busy} submitted={submitted}/>:null}</>:null}
 <Input inputKind="search" value={query} onChangeText={setQuery} placeholder="Search serial number"/>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{rows.length} matching serials · showing up to 100</Text>
 {rows.slice(0,100).map(u=><View key={String(u.product_id)+":"+String(u.serial)} style={{borderBottomWidth:1,borderBottomColor:C.border,paddingVertical:6,gap:3}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{String(u.serial)}</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{u.sale_id===null?(replaced(u.product_id,u.serial)?"Warranty replacement issued":"Available"):"Sold · Sale #"+u.sale_id+" · Line "+u.line_no}{!product?" · Product #"+u.product_id:""}</Text>{u.sale_id!==null?<Text style={{fontSize:UI_TYPE.body,color:typeof u.warranty_until==="string"&&u.warranty_until>=today?C.success:C.muted}}>{u.warranty_until?"Warranty through "+u.warranty_until+(String(u.warranty_until)<today?" · Expired":" · Active"):"No warranty"}</Text>:null}{!product&&u.sale_id!==null&&typeof u.warranty_until==="string"&&u.warranty_until>=today&&!claims.some(c=>c.product_id===u.product_id&&c.original_serial===u.serial)?<Button compact secondary label="Warranty replacement" disabled={busy||!!claim} onPress={()=>{setClaim({productId:Number(u.product_id),serial:String(u.serial)});setReplacement("");setReason("");claimRequest.current=null;}}/>:null}</View>)}
 {!product&&claim?<View style={{gap:6}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Replace {claim.serial} · same product only</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Defective unit stays out of sellable stock. No new sale or payment is recorded.</Text><Input rule={replacementRule} submitted={claimSubmitted} value={replacement} onChangeText={v=>{if(!busy&&!claimRequest.current)setReplacement(v);}}/><Input rule={reasonRule} submitted={claimSubmitted} value={reason} onChangeText={v=>{if(!busy&&!claimRequest.current)setReason(v);}}/><Button compact label={busy?"Recording…":"Confirm replacement"} disabled={busy} onPress={()=>void confirmClaim()}/><Button compact secondary label="Cancel" disabled={busy} onPress={()=>{setClaim(null);claimRequest.current=null;}}/></View>:null}
 {!product?claims.slice(-100).reverse().map(c=><Text key={String(c.id)} style={{fontSize:UI_TYPE.body,color:C.muted}}>WC-{c.id} · {c.original_serial} → {c.replacement_serial} · {c.claim_day} · {c.reason}</Text>):null}
 </>}
 {error?<Text accessibilityRole="alert" style={{fontSize:UI_TYPE.body,color:C.red}}>{error}</Text>:null}</ScrollView>
 <View style={{flexDirection:"row",justifyContent:"flex-end",gap:8}}><Button compact secondary label="Close" disabled={busy} onPress={close}/>{!records&&error?<Button compact label="Retry" onPress={()=>setAttempt(v=>v+1)}/>:null}{product&&records?<Button compact label={busy?"Saving…":product.serialTracking?"Receive serials":"Enable serial tracking"} disabled={busy} onPress={()=>void save()}/>:null}</View>
 </View></View></Modal>;
}
