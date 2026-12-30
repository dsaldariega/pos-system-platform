import {numberRule,parseNumericInput} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import React,{useEffect,useState} from "react";
import {Text,View} from "react-native";
import {Button,FilterDropdown,Input,InlineNotice} from "../../components/ui";
import {useTheme} from "../../context/theme";
import type {PurchaseInput,Supplier} from "../../db/purchasing";

export type PurchaseFieldsValue={supplierId:number|null;total:string};
export const emptyPurchaseFields=():PurchaseFieldsValue=>({supplierId:null,total:""});
export function parsePurchaseFields(v:PurchaseFieldsValue):PurchaseInput|undefined{
 const text=v.total.trim();
 if(!text&&v.supplierId===null)return undefined;
 return {supplierId:v.supplierId,totalCentavos:parseNumericInput(text,{scale:100,required:false,allowZero:true})};
}
export function PurchaseFields({load,value,onChange,disabled=false,submitted=false}:{load:()=>Promise<Supplier[]>;value:PurchaseFieldsValue;onChange:(v:PurchaseFieldsValue)=>void;disabled?:boolean;submitted?:boolean}){
 const {colors:C}=useTheme();
 const [suppliers,setSuppliers]=useState<Supplier[]|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let live=true;setError(false);load().then(v=>{if(live)setSuppliers(v.filter(s=>!s.archived));}).catch(()=>{if(live)setError(true);});return()=>{live=false;};},[load,attempt]);
 return <View style={{gap:7,padding:10,borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl,backgroundColor:C.surfaceAlt}}>
 <Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Purchase details (optional)</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Record the supplier and total purchase cost of this received quantity. Leave cost blank if unknown.</Text>
 <FilterDropdown label="Supplier" value={value.supplierId===null?"none":String(value.supplierId)} options={[{label:"No supplier selected",value:"none"},...(suppliers??[]).map(s=>({label:s.name,value:String(s.id)}))]} disabled={disabled||suppliers===null||error} onSelect={v=>onChange({...value,supplierId:v==="none"?null:Number(v)})}/>
 {error?<><InlineNotice tone="warning" message="Supplier list unavailable. You may still record the purchase cost."/><Button compact secondary label="Retry suppliers" disabled={disabled} onPress={()=>setAttempt(v=>v+1)}/></>:suppliers===null?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Loading suppliers…</Text>:!suppliers.length?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Add suppliers from Inventory → Suppliers.</Text>:null}
 <Input rule={numberRule("Total purchase cost (₱)",100,{required:false,allowZero:true})} submitted={submitted} value={value.total} editable={!disabled} onChangeText={total=>onChange({...value,total})} placeholder="e.g. 2000.00"/>
 </View>;
}
