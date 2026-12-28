import React from "react";
import {Image,Pressable,Text,View} from "react-native";
import {useTheme} from "../../context/theme";
import {TOUCH_TARGET,UI_TYPE} from "../../theme/ui-metrics";
import type {AppearanceMode} from "../../theme/types";

const modes=[
 {id:"light",label:"Light",image:require("../../../assets/header/sun.png")},
 {id:"dark",label:"Dark",image:require("../../../assets/header/moon.png")},
 {id:"system",label:"System",image:null},
] as const;

/** Use the existing header icon artwork and a matching monitor outline. */
function ModeIcon({mode,color}:{mode:typeof modes[number];color:string}){
 if(mode.image!==null)return <Image accessible={false} source={mode.image} resizeMode="contain" style={{width:20,height:20,tintColor:color}}/>;
 return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{width:20,height:20,alignItems:"center",justifyContent:"center"}}>
  <View style={{width:19,height:13,borderWidth:1.8,borderColor:color,borderRadius:2}}/>
  <View style={{height:3,width:2,backgroundColor:color}}/>
  <View style={{height:2,width:10,borderRadius:1,backgroundColor:color}}/>
 </View>;
}

export function AppearanceModeSelector({value,onChange,disabled=false}:{value:AppearanceMode;onChange:(mode:AppearanceMode)=>void;disabled?:boolean}){
 const {colors:C}=useTheme();
 return <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}} accessibilityRole="radiogroup">
  {modes.map(mode=>{
   const selected=value===mode.id,color=selected?"#FFFFFF":C.text;
   return <Pressable key={mode.id} accessibilityRole="radio" accessibilityLabel={mode.label+" appearance"} accessibilityState={{checked:selected,disabled}} disabled={disabled} onPress={()=>onChange(mode.id)}
    style={({pressed})=>({flexDirection:"row",alignItems:"center",justifyContent:"center",gap:8,minWidth:104,minHeight:TOUCH_TARGET,flexGrow:1,paddingHorizontal:12,paddingVertical:8,borderRadius:C.radiusControl,borderWidth:1,borderColor:selected?C.primaryButton:C.border,backgroundColor:selected?C.primaryButton:C.surfaceAlt,opacity:disabled?0.48:pressed?0.8:1})}>
    <ModeIcon mode={mode} color={color}/><Text style={{color,fontSize:UI_TYPE.body,fontWeight:"800"}}>{mode.label}</Text>
   </Pressable>;
  })}
 </View>;
}
