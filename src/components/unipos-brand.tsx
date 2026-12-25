import React from "react";
import {Image,Text,View,type StyleProp,type ViewStyle} from "react-native";
import {useTheme} from "../context/theme";
import {BRAND,BRAND_PRESENTATION,BRAND_LAYOUT,brandSurfaceStyle} from "../theme/brand";
const marks={light:require("../../assets/brand/symbol.png"),dark:require("../../assets/brand/symbol-inverse.png")};
export function UniPOSMark({size=BRAND_LAYOUT.sidebar.mark,inverse=false}:{size?:number;inverse?:boolean}){
 return <Image accessible={false} source={marks[inverse?"dark":"light"]} resizeMode="contain" style={{width:size,height:size,flexShrink:0}}/>;
}
/** Select the matching lockup for the actual surface; a fixed canvas is needed only
 * when a custom business theme makes the brand colors unreadable. */
export function UniPOSBrand({compact=false,tagline=false,centered=false,surface="background",style}:{compact?:boolean;tagline?:boolean;centered?:boolean;surface?:"background"|"panel";style?:StyleProp<ViewStyle>}){
 const {mode,colors:C}=useTheme(),p=BRAND_PRESENTATION[mode];
 const m=BRAND_LAYOUT[centered?"centered":compact?"compact":"regular"];
 const background=surface==="panel"?C.white:C.bg;
 const canvas=brandSurfaceStyle(mode,background);
 const textAlign=centered?"center" as const:"left" as const;
 return <View accessible accessibilityLabel={BRAND.fullName+(tagline?". "+BRAND.tagline:"")} style={[{alignSelf:centered?"center":"flex-start",alignItems:centered?"center":"flex-start",maxWidth:"100%",flexShrink:1,gap:BRAND_LAYOUT.tagline.gap,borderRadius:C.radiusControl,...canvas},style]}>
  <View style={{flexDirection:centered?"column":"row",alignItems:"center",maxWidth:"100%",gap:m.gap}}>
   <UniPOSMark size={m.mark} inverse={mode==="dark"}/>
   <View style={{flexShrink:1,minWidth:0,alignItems:centered?"center":"flex-start",gap:2}}>
    <Text style={{fontSize:m.wordmark,lineHeight:m.wordmarkLine,includeFontPadding:false,fontWeight:"900",color:p.wordmark,textAlign}}>Uni<Text style={{color:p.accent}}>POS</Text></Text>
    <Text style={{fontSize:m.subtitle,lineHeight:m.subtitleLine,includeFontPadding:false,fontWeight:"700",letterSpacing:m.tracking,color:p.wordmark,textAlign}}>SYSTEM PLATFORM</Text>
   </View>
  </View>
  {tagline?<Text style={{fontSize:BRAND_LAYOUT.tagline.font,lineHeight:BRAND_LAYOUT.tagline.line,includeFontPadding:false,color:p.wordmark,textAlign}}>{BRAND.tagline}</Text>:null}
 </View>;
}
