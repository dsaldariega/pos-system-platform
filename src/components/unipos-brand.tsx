import React from "react";
import {Image,Text,View,type StyleProp,type ViewStyle} from "react-native";
import {useTheme} from "../context/theme";
import {BRAND,BRAND_PRESENTATION} from "../theme/brand";
import {UI_TYPE} from "../theme/ui-metrics";
const marks={light:require("../../assets/brand/symbol.png"),dark:require("../../assets/brand/symbol-inverse.png")};
export function UniPOSMark({size=40,inverse=false}:{size?:number;inverse?:boolean}){
 return <Image accessible={false} source={marks[inverse?"dark":"light"]} resizeMode="contain" style={{width:size,height:size,flexShrink:0}}/>;
}
/** Fixed brand canvas ensures readable colors even with a custom business palette. */
export function UniPOSBrand({compact=false,tagline=false,style}:{compact?:boolean;tagline?:boolean;style?:StyleProp<ViewStyle>}){
 const {mode,colors:C}=useTheme(),p=BRAND_PRESENTATION[mode],size=compact?40:56;
 return <View accessible accessibilityLabel={BRAND.fullName+(tagline?". "+BRAND.tagline:"")} style={[{flexDirection:"row",alignItems:"center",alignSelf:"flex-start",maxWidth:"100%",gap:8,paddingHorizontal:8,paddingVertical:4,borderRadius:C.radiusControl,backgroundColor:p.background},style]}>
  <UniPOSMark size={size} inverse={mode==="dark"}/>
  <View style={{flexShrink:1,gap:2}}>
   <Text style={{fontSize:compact?UI_TYPE.heading:26,fontWeight:"900",color:p.wordmark}}>Uni<Text style={{color:p.accent}}>POS</Text></Text>
   <Text style={{fontSize:UI_TYPE.caption,fontWeight:"700",letterSpacing:1.1,color:p.wordmark}}>SYSTEM PLATFORM</Text>
   {tagline?<Text style={{fontSize:UI_TYPE.body,color:p.wordmark}}>{BRAND.tagline}</Text>:null}
  </View>
 </View>;
}
