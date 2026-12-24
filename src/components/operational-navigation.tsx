import React from "react";
import {Image,Pressable,ScrollView,Text,View} from "react-native";
import {useTheme} from "../context/theme";
import type {BusinessProfile} from "../business/types";
export const OPERATIONAL_TABS=["POS","Dashboard","Inventory","Reports","Activity"] as const;
export type OperationalTab=(typeof OPERATIONAL_TABS)[number];
export const OPERATIONAL_TITLES:Record<OperationalTab,string>={POS:"Point of sale",Dashboard:"Dashboard",Inventory:"Inventory",Reports:"Reports",Activity:"Activity history"};
const icons:Record<OperationalTab,string>={POS:"▣",Dashboard:"▦",Inventory:"⬡",Reports:"▥",Activity:"☷"};
export function OperationalNavigation({profile,tab,onChange,wide,disabled}:{profile:BusinessProfile;tab:OperationalTab;onChange:(tab:OperationalTab)=>void;wide:boolean;disabled?:(tab:OperationalTab)=>boolean}){
 const {colors:C}=useTheme();
 const buttons=OPERATIONAL_TABS.map(t=>{
 const inactive=disabled?.(t)??false,selected=tab===t;
 return <Pressable key={t} accessibilityRole="button" accessibilityState={{selected,disabled:inactive}} disabled={inactive} onPress={()=>onChange(t)} style={wide?{width:"100%",minHeight:58,paddingVertical:9,paddingHorizontal:2,borderRadius:C.radiusControl,backgroundColor:selected?C.navActive:"transparent",alignItems:"center",justifyContent:"center",gap:3,opacity:inactive&&!selected?0.45:1}:{flex:1,minHeight:44,alignItems:"center",justifyContent:"center",paddingVertical:8,borderBottomWidth:3,borderBottomColor:selected?C.greenMid:"transparent",opacity:inactive&&!selected?0.45:1}}>
 {wide?<Text accessibilityElementsHidden style={{fontSize:19,lineHeight:22,fontWeight:"600",color:"#FFFFFF",textAlign:"center"}}>{icons[t]}</Text>:null}
 <Text numberOfLines={1} style={{fontSize:10,fontWeight:"800",color:wide?(selected?"#FFFFFF":"rgba(255,255,255,0.75)"):(selected?C.greenMid:C.muted),textAlign:"center"}}>{t}</Text>
 </Pressable>;
 });
 if(!wide)return <View style={{flexDirection:"row",backgroundColor:C.white,borderTopWidth:1,borderTopColor:C.border}}>{buttons}</View>;
 return <View style={{width:76,backgroundColor:C.sidebar,paddingHorizontal:4,paddingVertical:8}}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{gap:6}}>
 <View style={{alignItems:"center",paddingVertical:6,borderBottomWidth:1,borderBottomColor:"rgba(255,255,255,0.18)",marginBottom:4}}>
 {profile.logoUri?<Image source={{uri:profile.logoUri}} resizeMode="contain" style={{width:42,height:42,marginBottom:4}}/>:null}
 <Text numberOfLines={2} style={{fontSize:13,fontWeight:"800",color:"#FFFFFF",textAlign:"center"}}>{profile.name}</Text>
 </View>{buttons}</ScrollView></View>;
}
