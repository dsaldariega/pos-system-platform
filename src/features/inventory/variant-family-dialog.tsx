import {numberRule,parseRequiredNumericInput,type FieldRule} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import React,{useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop,Input} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {buildVariantCombinations,type VariantAxis,type VariantCombination,type VariantSkuInput} from "../../templates/variant-drafts";
import {parseScaledInput} from "../pos/quantity-input";
type Parent={name:string;category:string;subcategory?:string};
type RowInput={sku:string;price:string;stock:string;low:string};
type Preview={parent:Parent;axes:VariantAxis[];combinations:VariantCombination[]};
const emptyRow:RowInput={sku:"",price:"",stock:"0",low:"5"};
const whole=(v:string)=>parseRequiredNumericInput(v,{scale:1,allowZero:true});
export function VariantFamilyDialog({defaultCategory,onClose,onSave}:{defaultCategory:string;onClose:()=>void;onSave:(parent:Parent,axes:readonly VariantAxis[],inputs:Readonly<Record<string,VariantSkuInput>>)=>Promise<void>}){
 const {colors:C}=useTheme(),lock=useRef(false);
 const [name,setName]=useState(""),[category,setCategory]=useState(defaultCategory),[subcategory,setSubcategory]=useState("");
 const [axes,setAxes]=useState([{name:"Size",values:""}]),[preview,setPreview]=useState<Preview|null>(null);
 const [rows,setRows]=useState<Record<string,RowInput>>({}),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [defaultPrice,setDefaultPrice]=useState(""),[submitted,setSubmitted]=useState(false),[priceSubmitted,setPriceSubmitted]=useState(false);
 function generate(){setSubmitted(true);
  try{
   if(!name.trim()||!category.trim()||category.trim().toLowerCase()==="all")throw Error("Enter a product name and category.");
   const normalized=axes.map(a=>({name:a.name.trim(),values:a.values.split(",").map(v=>v.trim())}));
   const combinations=buildVariantCombinations(normalized,100);
   setRows(Object.fromEntries(combinations.map((v,i)=>[v.key,{...emptyRow,sku:name.trim().replace(/\s+/g,"-").toUpperCase()+"-"+String(i+1).padStart(2,"0")}])));setSubmitted(false);setPreview({parent:{name:name.trim(),category:category.trim(),subcategory:subcategory.trim()},axes:normalized,combinations});setError("");
  }catch(e){setError(e instanceof Error?e.message:String(e));}
 }
 function update(key:string,field:keyof RowInput,value:string){setRows(old=>({...old,[key]:{...old[key],[field]:value}}));}
 function applyPrice(){setPriceSubmitted(true);try{parseScaledInput(defaultPrice,100);setRows(old=>Object.fromEntries(Object.entries(old).map(([k,v])=>[k,{...v,price:defaultPrice}])));setError("");}catch(e){setError(String(e));}}
 async function save(){setSubmitted(true);
  if(lock.current||!preview)return;lock.current=true;setBusy(true);setError("");
  try{
   const inputs=Object.fromEntries(preview.combinations.map(v=>{const row=rows[v.key];if(!row?.sku.trim())throw Error("Enter a SKU for "+v.label+".");return [v.key,{sku:row.sku.trim(),priceCentavos:parseScaledInput(row.price,100),openingStock:whole(row.stock),lowStock:whole(row.low)}];}));
   await onSave(preview.parent,preview.axes,inputs);onClose();
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{lock.current=false;setBusy(false);}
 }
 function close(){if(!lock.current)onClose();}
 const field=(label:string,value:string,change:(v:string)=>void,keyboardType:"default"|"number-pad"|"decimal-pad"="default")=>{const rule:FieldRule=keyboardType==="number-pad"?numberRule(label,1,{allowZero:true}):keyboardType==="decimal-pad"?numberRule(label,100):{kind:label==="SKU"?"identifier":"text",label,required:!label.includes("(optional)")};return <View style={{flex:1,minWidth:105,gap:3}}><Input value={value} rule={rule} submitted={label==="Price for all (PHP)"?priceSubmitted:submitted} editable={!busy} onChangeText={v=>{if(!lock.current)change(v);}}/></View>;};
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0009"}}><DialogBackdrop onClose={close}/><View style={{alignSelf:"center",width:"100%",maxWidth:760,maxHeight:"94%",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:10}}>
 <Text accessibilityRole="header" style={{color:C.text,fontSize:UI_TYPE.heading,fontWeight:"900"}}>Add product variants</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{preview?"Set a unique SKU, price and stock for each variant. All rows will be saved together.":"Define up to three attributes. Separate values with commas."}</Text>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:10}}>
 {!preview?<><View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{field("Product family",name,setName)}{field("Category",category,setCategory)}{field("Subcategory (optional)",subcategory,setSubcategory)}</View>
 {axes.map((a,i)=><View key={i} style={{flexDirection:"row",flexWrap:"wrap",alignItems:"flex-end",gap:8}}>{field("Attribute",a.name,v=>setAxes(old=>old.map((x,j)=>j===i?{...x,name:v}:x)))}{field("Values, e.g. S, M, L",a.values,v=>setAxes(old=>old.map((x,j)=>j===i?{...x,values:v}:x)))}{axes.length>1?<Button compact secondary label="Remove" onPress={()=>setAxes(old=>old.filter((_,j)=>j!==i))}/>:null}</View>)}
 <Button compact secondary label="Add attribute" disabled={axes.length>=3} onPress={()=>setAxes(old=>[...old,{name:"",values:""}])}/></>:<>
 <Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{preview.parent.name} · {preview.combinations.length} variants</Text>
 <View style={{flexDirection:"row",alignItems:"flex-end",gap:8}}>{field("Price for all (PHP)",defaultPrice,setDefaultPrice,"decimal-pad")}<Button compact secondary disabled={busy} label="Apply price" onPress={applyPrice}/></View>
 {preview.combinations.map(v=><View key={v.key} style={{gap:6,borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl,padding:8}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{v.label}</Text><View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{field("SKU",rows[v.key].sku,x=>update(v.key,"sku",x))}{field("Price (PHP)",rows[v.key].price,x=>update(v.key,"price",x),"decimal-pad")}{field("Opening stock",rows[v.key].stock,x=>update(v.key,"stock",x),"number-pad")}{field("Low stock",rows[v.key].low,x=>update(v.key,"low",x),"number-pad")}</View></View>)}
 </>}
 {error?<Text accessibilityRole="alert" style={{fontSize:UI_TYPE.body,color:C.red}}>{error}</Text>:null}</ScrollView>
 <View style={{flexDirection:"row",justifyContent:"flex-end",flexWrap:"wrap",gap:8}}><Button compact secondary label="Cancel" disabled={busy} onPress={close}/>{preview?<><Button compact secondary label="Back" disabled={busy} onPress={()=>{setPreview(null);setError("");}}/><Button compact label={busy?"Saving...":"Save "+preview.combinations.length+" variants"} disabled={busy} onPress={()=>void save()}/></>:<Button compact label="Generate variants" onPress={generate}/>}</View>
 </View></View></Modal>;
}
