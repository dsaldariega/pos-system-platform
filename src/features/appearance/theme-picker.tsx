import {UI_TYPE} from "../../theme/ui-metrics";
import React from "react";
import {Pressable,Text,View} from "react-native";
import {createTheme,useTheme} from "../../context/theme";
import {THEME_PRESETS,type ThemePresetId} from "../../theme/types";
export function ThemePicker({value,onChange,allowCustom=false,disabled=false}:{value:ThemePresetId;onChange:(value:ThemePresetId)=>void;allowCustom?:boolean;disabled?:boolean}){
 const {colors:C}=useTheme();
 const presets:readonly ThemePresetId[]=allowCustom?[...THEME_PRESETS,"custom"]:THEME_PRESETS;
 return <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
 {presets.map(id=>{
 const t=createTheme("light",id==="custom"?"forest":id),selected=value===id;
 return <Pressable key={id} accessibilityRole="button" accessibilityLabel={id+" theme"} accessibilityState={{selected,disabled}} disabled={disabled} onPress={()=>onChange(id)} style={{width:104,minHeight:76,padding:8,gap:6,alignItems:"center",justifyContent:"center",borderRadius:C.radiusControl,borderWidth:2,borderColor:selected?C.greenMid:C.border,backgroundColor:selected?C.pale:C.surfaceAlt}}>
 <View style={{flexDirection:"row",width:40,height:28,borderRadius:C.radiusControl,overflow:"hidden",borderWidth:1,borderColor:C.border}}>
 <View style={{flex:2,backgroundColor:t.primary}}/><View style={{flex:1,backgroundColor:id==="custom"?"#A855F7":t.greenMid}}/><View style={{flex:1,backgroundColor:t.pale}}/>
 </View><Text style={{fontWeight:selected?"900":"600",fontSize:UI_TYPE.body,color:C.text}}>{id[0].toUpperCase()+id.slice(1)}{selected?" ✓":""}</Text>
 </Pressable>;
 })}
 </View>;
}
