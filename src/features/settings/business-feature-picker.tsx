import React,{useState} from "react";
import {Text,View,Pressable} from "react-native";
import {Button} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {FEATURE_GROUPS,defaultBusinessFeatures,toggleBusinessFeature,type BusinessFeatures} from "../../templates/business-features";
export function BusinessFeaturePicker({templateId,value,onChange,disabled=false}:{templateId:string;value:BusinessFeatures;onChange:(v:BusinessFeatures)=>void;disabled?:boolean}){
 const {colors:C}=useTheme(),[error,setError]=useState("");
 return <View style={{gap:10}}><Text style={{fontWeight:"900",fontSize:17,color:C.text}}>Business Features</Text><Text style={{color:C.muted}}>Enable compatible capabilities from any preset. Required features are selected automatically. Turning off a prerequisite also turns off features that require it. Existing data is checked before saving.</Text><Text style={{color:C.text,fontWeight:"800"}}>{value.length} enabled</Text>
 {FEATURE_GROUPS.map(g=><View key={g.label} style={{gap:6}}><Text style={{color:C.text,fontWeight:"800"}}>{g.label}</Text><View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>{g.features.map(([id,label])=>{const checked=value.includes(id);return <Pressable key={id} accessibilityRole="checkbox" accessibilityState={{checked,disabled}} disabled={disabled} onPress={()=>{try{onChange(toggleBusinessFeature(value,id,!checked));setError("");}catch(e){setError(e instanceof Error?e.message:String(e));}}} style={{minHeight:48,width:"48%",flexGrow:1,padding:10,justifyContent:"center",borderWidth:1,borderColor:checked?C.greenMid:C.border,borderRadius:C.radiusControl,backgroundColor:checked?C.pale:C.surfaceAlt,opacity:disabled?0.6:1}}><Text style={{color:C.text}}>{checked?"☑ ":"☐ "}{label}</Text></Pressable>;})}</View></View>)}
 {error?<Text accessibilityRole="alert" style={{color:C.red}}>{error}</Text>:null}<Button secondary label="Restore preset defaults" disabled={disabled} onPress={()=>{onChange(defaultBusinessFeatures(templateId));setError("");}}/></View>;
}
