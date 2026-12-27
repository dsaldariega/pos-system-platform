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
export function BusinessPageHeading({profile,title,compact=false,sampleNotice=false}:{profile:BusinessProfile;title:string;compact?:boolean;sampleNotice?:boolean}){
 const {colors:C}=useTheme(),uri=profile.logoUri?.trim();
 return <View style={{flex:1,minWidth:0,flexDirection:"row",alignItems:"center",gap:8}}>
  {uri?<BusinessLogo key={uri} uri={uri} size={compact?32:44}/>:null}
  <View style={{flex:1,minWidth:0,gap:2}}>
   {sampleNotice?<Text numberOfLines={1} style={{color:C.warning,fontSize:12,fontWeight:"900"}}>DEMO — sample data only</Text>:null}
   <Text numberOfLines={1} style={{color:C.muted,fontSize:13,fontWeight:"700"}}>{profile.name}</Text>
   <Text accessibilityRole="header" numberOfLines={1} style={{color:C.text,fontWeight:"900",fontSize:compact?16:20}}>{title}</Text>
  </View>
 </View>;
}
