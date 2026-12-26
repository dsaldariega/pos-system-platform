import React,{useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop,Input} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {OperationalProduct} from "../../db/operational-catalog";
import {validateModifierGroups,type ModifierGroup} from "../../domain/preparation";
import {parseScaledInput} from "../pos/quantity-input";

type ChoiceDraft={id:string;label:string;price:string};
type GroupDraft={id:string;label:string;min:string;max:string;choices:ChoiceDraft[]};
function whole(value:string){if(!/^\d+$/.test(value.trim())||!Number.isSafeInteger(Number(value)))throw Error("Enter a whole selection limit.");return Number(value);}
function price(value:string){return /^0+(?:\.0{1,2})?$/.test(value.trim())?0:parseScaledInput(value,100);}
export function ModifierEditor({product,onClose,onSave}:{product:OperationalProduct;onClose:()=>void;onSave:(groups:ModifierGroup[])=>Promise<void>}){
 const {colors:C}=useTheme(),lock=useRef(false),sequence=useRef(0);
 const [groups,setGroups]=useState<GroupDraft[]>(()=> (product.modifiers??[]).map(g=>({id:g.id,label:g.label,min:String(g.min),max:String(g.max),choices:g.choices.map(ch=>({id:ch.id,label:ch.label,price:(ch.priceCentavos/100).toFixed(2)}))})));
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 function id(prefix:string,used:readonly string[]){let value:string;do{value=prefix+"-"+(++sequence.current);}while(used.includes(value));return value;}
 function updateGroup(groupId:string,change:(g:GroupDraft)=>GroupDraft){if(!lock.current)setGroups(old=>old.map(g=>g.id===groupId?change(g):g));}
 function updateChoice(groupId:string,choiceId:string,key:"label"|"price",value:string){updateGroup(groupId,g=>({...g,choices:g.choices.map(ch=>ch.id===choiceId?{...ch,[key]:value}:ch)}));}
 function addGroup(){if(lock.current)return;setGroups(old=>[...old,{id:id("group",old.map(g=>g.id)),label:"",min:"0",max:"1",choices:[{id:"choice-1",label:"",price:"0"}]}]);}
 function close(){if(!lock.current)onClose();}
 async function save(){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");
  try{
   const value=validateModifierGroups(groups.map(g=>({id:g.id,label:g.label.trim(),min:whole(g.min),max:whole(g.max),choices:g.choices.map(ch=>({id:ch.id,label:ch.label.trim(),priceCentavos:price(ch.price)}))})),product.id);
   await onSave(value);
  }catch(e){setError(e instanceof Error?e.message:String(e));lock.current=false;setBusy(false);return;}
  onClose();lock.current=false;setBusy(false);
 }
 const field=(label:string,value:string,change:(v:string)=>void,keyboardType:"default"|"number-pad"|"decimal-pad"="default")=><View style={{flex:1,minWidth:100,gap:3}}><Text style={{color:C.muted,fontSize:12,fontWeight:"700"}}>{label}</Text><Input value={value} keyboardType={keyboardType} onChangeText={v=>{if(!lock.current)change(v);}}/></View>;
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",backgroundColor:"#0009",padding:12}}><DialogBackdrop onClose={close}/><View style={{alignSelf:"center",width:"100%",maxWidth:720,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:10}}>
 <Text accessibilityRole="header" style={{color:C.text,fontSize:20,fontWeight:"900"}}>Product modifiers</Text>
 <Text style={{color:C.muted}}>{product.name} · Configure free choices and paid add-ons. Prices apply per item. Ingredient stock is not automatically deducted for these choices.</Text>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:10}}>
 {groups.map(g=><View key={g.id} style={{borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl,padding:10,gap:8}}>
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:8,alignItems:"flex-end"}}>{field("Group name",g.label,v=>updateGroup(g.id,x=>({...x,label:v})))}{field("Minimum",g.min,v=>updateGroup(g.id,x=>({...x,min:v})),"number-pad")}{field("Maximum",g.max,v=>updateGroup(g.id,x=>({...x,max:v})),"number-pad")}</View>
 <Text style={{color:C.muted}}>Minimum 0 is optional; minimum 1 or higher requires a selection.</Text>
 {g.choices.map(ch=><View key={ch.id} style={{flexDirection:"row",flexWrap:"wrap",gap:6,alignItems:"flex-end"}}>{field("Choice",ch.label,v=>updateChoice(g.id,ch.id,"label",v))}{field("Extra price (PHP)",ch.price,v=>updateChoice(g.id,ch.id,"price",v),"decimal-pad")}<Button compact secondary label="Remove" disabled={busy||g.choices.length<=1} onPress={()=>updateGroup(g.id,x=>({...x,choices:x.choices.filter(v=>v.id!==ch.id)}))}/></View>)}
 <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}><Button compact secondary label="Add choice" disabled={busy||g.choices.length>=50} onPress={()=>updateGroup(g.id,x=>({...x,choices:[...x.choices,{id:id("choice",x.choices.map(v=>v.id)),label:"",price:"0"}]}))}/><Button compact secondary label="Remove group" disabled={busy} onPress={()=>setGroups(old=>old.filter(x=>x.id!==g.id))}/></View>
 </View>)}
 {!groups.length?<Text style={{color:C.muted}}>No modifiers configured. Add a group to customize this product.</Text>:null}
 <Button compact secondary label="Add modifier group" disabled={busy||groups.length>=20} onPress={addGroup}/>
 {error?<Text accessibilityRole="alert" style={{color:C.red}}>{error}</Text>:null}
 </ScrollView>
 <View style={{flexDirection:"row",justifyContent:"flex-end",gap:8}}><Button compact secondary label="Cancel" disabled={busy} onPress={close}/><Button compact label={busy?"Saving...":"Save modifiers"} disabled={busy} onPress={()=>void save()}/></View>
 </View></View></Modal>;
}
