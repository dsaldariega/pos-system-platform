import {numberRule,parseRequiredNumericInput,type FieldRule} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import {stockScale,stockLabel} from "../../domain/selling";
import React,{useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop,Input} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {OperationalProduct} from "../../db/operational-catalog";
import {validateModifierGroups,type ModifierGroup} from "../../domain/preparation";
import {parseScaledInput} from "../pos/quantity-input";

type ChoiceDraft={id:string;label:string;price:string;ingredients?:{productId:number;quantity:string}[]};
type GroupDraft={id:string;label:string;min:string;max:string;choices:ChoiceDraft[]};
function whole(value:string){return parseRequiredNumericInput(value,{scale:1,allowZero:true});}
function price(value:string){return parseRequiredNumericInput(value,{scale:100,allowZero:true});}
export function ModifierEditor({product,items,onClose,onSave}:{product:OperationalProduct;items:readonly OperationalProduct[];onClose:()=>void;onSave:(groups:ModifierGroup[])=>Promise<void>}){
 const {colors:C}=useTheme(),lock=useRef(false),sequence=useRef(0);
 const [groups,setGroups]=useState<GroupDraft[]>(()=> (product.modifiers??[]).map(g=>({id:g.id,label:g.label,min:String(g.min),max:String(g.max),choices:g.choices.map(ch=>({id:ch.id,label:ch.label,price:(ch.priceCentavos/100).toFixed(2),ingredients:ch.ingredients?.map(i=>({productId:i.productId,quantity:String(i.quantity/stockScale(items.find(p=>p.id===i.productId)?.stockUnit??"piece"))}))}))})));
 const [link,setLink]=useState<{groupId:string;choiceId:string;sku:string}|null>(null);
 const raw=items.filter(p=>p.ingredientOnly);
 function changeIngredient(groupId:string,choiceId:string,change:(rows:NonNullable<ChoiceDraft["ingredients"]>)=>NonNullable<ChoiceDraft["ingredients"]>){updateGroup(groupId,g=>({...g,choices:g.choices.map(ch=>ch.id===choiceId?{...ch,ingredients:change(ch.ingredients??[])}:ch)}));}
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 function id(prefix:string,used:readonly string[]){let value:string;do{value=prefix+"-"+(++sequence.current);}while(used.includes(value));return value;}
 function updateGroup(groupId:string,change:(g:GroupDraft)=>GroupDraft){if(!lock.current)setGroups(old=>old.map(g=>g.id===groupId?change(g):g));}
 function updateChoice(groupId:string,choiceId:string,key:"label"|"price",value:string){updateGroup(groupId,g=>({...g,choices:g.choices.map(ch=>ch.id===choiceId?{...ch,[key]:value}:ch)}));}
 function addGroup(){if(lock.current)return;setGroups(old=>[...old,{id:id("group",old.map(g=>g.id)),label:"",min:"0",max:"1",choices:[{id:"choice-1",label:"",price:"0"}]}]);}
 function close(){if(!lock.current)onClose();}
 const [submitted,setSubmitted]=useState(false);
 async function save(){setSubmitted(true);
  if(lock.current)return;lock.current=true;setBusy(true);setError("");
  try{
   const value=validateModifierGroups(groups.map(g=>({id:g.id,label:g.label.trim(),min:whole(g.min),max:whole(g.max),choices:g.choices.map(ch=>({id:ch.id,label:ch.label.trim(),priceCentavos:price(ch.price),ingredients:(ch.ingredients??[]).map(i=>{const p=raw.find(p=>p.id===i.productId);if(!p)throw Error("Remove the unavailable add-on ingredient.");return {productId:i.productId,quantity:parseScaledInput(i.quantity,stockScale(p.stockUnit))};})}))})),product.id);
   await onSave(value);
  }catch(e){setError(e instanceof Error?e.message:String(e));lock.current=false;setBusy(false);return;}
  onClose();lock.current=false;setBusy(false);
 }
 const field=(label:string,value:string,change:(v:string)=>void,keyboardType:"default"|"number-pad"|"decimal-pad"="default")=>{const search=label==="Find ingredient by SKU or name",rule:FieldRule|undefined=search?undefined:keyboardType==="number-pad"?numberRule(label,1,{allowZero:label==="Minimum"||label==="Maximum"}):keyboardType==="decimal-pad"?numberRule(label,label==="Extra price (PHP)"?100:1000,{allowZero:label==="Extra price (PHP)"}):{kind:"text",label,required:true};return <View style={{flex:1,minWidth:100,gap:3}}><Input label={search?label:undefined} inputKind={search?"search":undefined} rule={rule} submitted={submitted} value={value} editable={!busy} onChangeText={v=>{if(!lock.current)change(v);}}/></View>;};
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",backgroundColor:"#0009",padding:12}}><DialogBackdrop onClose={close}/><View style={{alignSelf:"center",width:"100%",maxWidth:720,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:10}}>
 <Text accessibilityRole="header" style={{color:C.text,fontSize:UI_TYPE.heading,fontWeight:"900"}}>Product modifiers</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{product.name} · Configure free choices and paid add-ons. Prices apply per item. Link optional ingredient-only stock to a choice to deduct it during checkout.</Text>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:10}}>
 {groups.map(g=><View key={g.id} style={{borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl,padding:10,gap:8}}>
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:8,alignItems:"flex-end"}}>{field("Group name",g.label,v=>updateGroup(g.id,x=>({...x,label:v})))}{field("Minimum",g.min,v=>updateGroup(g.id,x=>({...x,min:v})),"number-pad")}{field("Maximum",g.max,v=>updateGroup(g.id,x=>({...x,max:v})),"number-pad")}</View>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Minimum 0 is optional; minimum 1 or higher requires a selection.</Text>
 {g.choices.map(ch=><View key={ch.id} style={{gap:6,borderBottomWidth:1,borderBottomColor:C.border,paddingBottom:8}}><View style={{flexDirection:"row",flexWrap:"wrap",gap:6,alignItems:"flex-end"}}>{field("Choice",ch.label,v=>updateChoice(g.id,ch.id,"label",v))}{field("Extra price (PHP)",ch.price,v=>updateChoice(g.id,ch.id,"price",v),"decimal-pad")}<Button compact secondary label="Remove" disabled={busy||g.choices.length<=1} onPress={()=>updateGroup(g.id,x=>({...x,choices:x.choices.filter(v=>v.id!==ch.id)}))}/></View>{(ch.ingredients??[]).map(i=>{const p=raw.find(p=>p.id===i.productId);return <View key={i.productId} style={{flexDirection:"row",alignItems:"flex-end",gap:6}}>{field((p?.name??"Unavailable ingredient")+" ("+(p?stockLabel(p.stockUnit):"?")+") per item",i.quantity,v=>changeIngredient(g.id,ch.id,rows=>rows.map(row=>row.productId===i.productId?{...row,quantity:v}:row)),p?.stockUnit==="piece"?"number-pad":"decimal-pad")}<Button compact secondary label="Remove ingredient" disabled={busy} onPress={()=>changeIngredient(g.id,ch.id,rows=>rows.filter(row=>row.productId!==i.productId))}/></View>;})}{link?.groupId===g.id&&link.choiceId===ch.id?<View style={{gap:4}}>{field("Find ingredient by SKU or name",link.sku,v=>setLink({...link,sku:v}))}{raw.filter(p=>!(ch.ingredients??[]).some(i=>i.productId===p.id)&&(p.name+" "+p.sku).toLowerCase().includes(link.sku.trim().toLowerCase())).slice(0,15).map(p=><Button key={p.id} compact secondary label={p.name+" · "+p.sku} disabled={busy} onPress={()=>{changeIngredient(g.id,ch.id,rows=>[...rows,{productId:p.id,quantity:""}]);setLink(null);}}/>)}</View>:null}<Button compact secondary label="Link ingredient" disabled={busy||!raw.length||(ch.ingredients?.length??0)>=100} onPress={()=>setLink({groupId:g.id,choiceId:ch.id,sku:""})}/></View>)}
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}><Button compact secondary label="Add choice" disabled={busy||g.choices.length>=50} onPress={()=>updateGroup(g.id,x=>({...x,choices:[...x.choices,{id:id("choice",x.choices.map(v=>v.id)),label:"",price:"0"}]}))}/><Button compact secondary label="Remove group" disabled={busy} onPress={()=>setGroups(old=>old.filter(x=>x.id!==g.id))}/></View>
 </View>)}
 {!groups.length?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>No modifiers configured. Add a group to customize this product.</Text>:null}
 <Button compact secondary label="Add modifier group" disabled={busy||groups.length>=20} onPress={addGroup}/>
 {error?<Text accessibilityRole="alert" style={{fontSize:UI_TYPE.body,color:C.red}}>{error}</Text>:null}
 </ScrollView>
 <View style={{flexDirection:"row",justifyContent:"flex-end",gap:8}}><Button compact secondary label="Cancel" disabled={busy} onPress={close}/><Button compact label={busy?"Saving...":"Save modifiers"} disabled={busy} onPress={()=>void save()}/></View>
 </View></View></Modal>;
}
