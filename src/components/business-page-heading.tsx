import {UI_TYPE} from "../theme/ui-metrics";
import React,{useState} from "react";
import {Image,Text,View} from "react-native";
import type {BusinessProfile} from "../business/types";
import {useTheme} from "../context/theme";

function BusinessLogo({uri,size}:{uri:string;size:number}){
 const {colors:C}=useTheme(),[failed,setFailed]=useState(false);
 if(failed)return null;
 return <Image accessible={false} source={{uri}} onError={()=>setFailed(true)} resizeMode="contain" style={{width:size,height:size,flexShrink:0,borderRadius:C.radiusImage}}/>;
}

/** Operational pages use the owner's branding, never a platform-logo fallback. */
export function BusinessPageHeading({profile,compact=false,sampleNotice=false}:{profile:BusinessProfile;compact?:boolean;sampleNotice?:boolean}){
 const {colors:C}=useTheme(),uri=profile.logoUri?.trim();
 return <View style={{flex:1,minWidth:0,flexDirection:"row",alignItems:"center",gap:8}}>
  {uri?<BusinessLogo key={uri} uri={uri} size={compact?32:44}/>:null}
  <View style={{flex:1,minWidth:0,gap:2}}>
   {sampleNotice?<Text numberOfLines={1} style={{color:C.warning,fontSize: UI_TYPE.caption,fontWeight:"900"}}>DEMO — sample data only</Text>:null}
   <Text accessibilityRole="header" numberOfLines={1} style={{color:C.text,fontWeight:"900",fontSize:compact?16:20}}>{profile.name}</Text>
  </View>
 </View>;
}
