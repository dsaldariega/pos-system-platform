import {UniPOSMark} from "./unipos-brand";
import {BRAND,BRAND_LAYOUT} from "../theme/brand";
import React from "react";
import {Image,Pressable,ScrollView,Text,View} from "react-native";
import {useTheme} from "../context/theme";
import {SIDE_NAV_WIDTH,TOUCH_TARGET} from "../theme/ui-metrics";
import type {BusinessProfile} from "../business/types";
export const OPERATIONAL_TABS=["POS","Dashboard","Inventory","Reports","Activity"] as const;
export type OperationalTab=(typeof OPERATIONAL_TABS)[number];
export const OPERATIONAL_TITLES:Record<OperationalTab,string>={POS:"Point of sale",Dashboard:"Dashboard",Inventory:"Inventory",Reports:"Reports",Activity:"Activity history"};
const icons:Record<OperationalTab,string>={POS:"▣",Dashboard:"▦",Inventory:"⬡",Reports:"▥",Activity:"☷"};
export function OperationalNavigation({profile,tab,onChange,wide,disabled,narrow=false}:{profile:BusinessProfile;tab:OperationalTab;onChange:(tab:OperationalTab)=>void;wide:boolean;narrow?:boolean;disabled?:(tab:OperationalTab)=>boolean}){
 const {colors:C}=useTheme();
 const buttons=OPERATIONAL_TABS.map(t=>{
 const inactive=disabled?.(t)??false,selected=tab===t;
 return <Pressable key={t} accessibilityRole="button" accessibilityLabel={OPERATIONAL_TITLES[t]} accessibilityState={{selected,disabled:inactive}} disabled={inactive} onPress={()=>{if(!selected)onChange(t);}} style={({pressed})=>({...(wide?{width:"100%" as const,minHeight:narrow?TOUCH_TARGET:62,paddingVertical:narrow?4:8,paddingHorizontal:3,borderRadius:C.radiusControl,backgroundColor:selected?C.navActive:pressed?"rgba(255,255,255,0.14)":"transparent",borderWidth:1,borderColor:selected?"rgba(255,255,255,0.70)":"transparent"}:{flex:1,minHeight:TOUCH_TARGET+4,paddingVertical:6,borderTopWidth:3,borderTopColor:selected?C.greenMid:"transparent",backgroundColor:selected?C.pale:pressed?C.surfaceAlt:C.white}),alignItems:"center",justifyContent:"center",gap:3,opacity:inactive&&!selected?0.48:1})}>
 {wide&&!narrow?<Text accessibilityElementsHidden importantForAccessibility="no" style={{fontSize:22,lineHeight:25,fontWeight:"700",color:"#FFFFFF",textAlign:"center"}}>{icons[t]}</Text>:null}
 <Text style={{fontSize:wide?13:12,fontWeight:selected?"900":"700",color:wide?"#FFFFFF":selected?C.green:C.text,textAlign:"center"}}>{t}</Text>
 </Pressable>;
 });
 if(!wide)return <View style={{flexDirection:"row",backgroundColor:C.white,borderTopWidth:1,borderTopColor:C.border}}>{buttons}</View>;
 return <View style={{width:narrow?82:SIDE_NAV_WIDTH,backgroundColor:C.sidebar,paddingHorizontal:5,paddingVertical:7}}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{gap:5}}>
 {!narrow?<View style={{alignItems:"center",paddingVertical:8,borderBottomWidth:1,borderBottomColor:"rgba(255,255,255,0.22)",marginBottom:3}}><View accessible accessibilityLabel={profile.logoUri?"Business logo":BRAND.name} style={{width:BRAND_LAYOUT.sidebar.cell,height:BRAND_LAYOUT.sidebar.cell,alignItems:"center",justifyContent:"center",borderRadius:C.radiusImage,...(!profile.logoUri?{backgroundColor:BRAND.forest}:{})}}>{profile.logoUri?<Image accessible={false} source={{uri:profile.logoUri}} resizeMode="contain" style={{width:BRAND_LAYOUT.sidebar.mark,height:BRAND_LAYOUT.sidebar.mark,borderRadius:C.radiusImage}}/>:<UniPOSMark inverse/>}</View></View>:null}
 {buttons}</ScrollView></View>;
}
