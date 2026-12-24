import React from "react";
import {Image,Pressable} from "react-native";
import {useTheme} from "../context/theme";
import {TOUCH_TARGET} from "../theme/ui-metrics";
const icons={settings:require("../../assets/header/settings.png"),appearance:require("../../assets/header/appearance.png"),sun:require("../../assets/header/sun.png"),moon:require("../../assets/header/moon.png")};
export function HeaderAction({icon,label,onPress,disabled=false}:{icon:keyof typeof icons;label:string;onPress:()=>void;disabled?:boolean}){
 const {colors:C}=useTheme();
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>({width:TOUCH_TARGET,height:TOUCH_TARGET,flexShrink:0,alignItems:"center",justifyContent:"center",borderRadius:C.radiusControl,borderWidth:1,borderColor:C.border,backgroundColor:pressed?C.pale:C.surfaceAlt,opacity:disabled?0.42:1})}>
 <Image source={icons[icon]} accessible={false} resizeMode="contain" style={{width:24,height:24,tintColor:C.text}}/>
 </Pressable>;
}
