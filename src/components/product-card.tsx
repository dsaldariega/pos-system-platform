import React from "react";
import {Image,Pressable,Text,View,useWindowDimensions} from "react-native";
import type {Product} from "@/types";
import {presentLegacyProduct,type CatalogPresentation} from "@/features/pos/catalog-presentation";
import {useTheme} from "@/context/theme";
import {UI_TYPE} from "../theme/ui-metrics";

export function ProductCard({p,onPress,compact=false}:{p:Product;onPress:()=>void;compact?:boolean}){
 return <CatalogCard p={presentLegacyProduct(p)} onPress={onPress} compact={compact}/>;
}
export function CatalogCard({p,onPress,compact=false}:{p:CatalogPresentation;onPress:()=>void;compact?:boolean}){
 const {colors:C}=useTheme(),{fontScale}=useWindowDimensions();
 const stockColor=p.outOfStock?C.red:p.lowStock?C.warning:C.success;
 const stockBg=p.outOfStock?C.redBg:p.lowStock?C.warningBg:C.successBg;
 const h=(compact?166:180)+Math.ceil(Math.max(0,fontScale-1)*115);
 const nameHeight=Math.ceil(40*Math.max(1,fontScale));
 const imageWidth=compact?56:64;
 return <Pressable accessibilityRole="button" accessibilityLabel={p.name+", "+p.priceLabel+p.priceUnit+", "+(p.outOfStock?"out of stock":p.stockLabel+" available")} accessibilityState={{disabled:!p.selectable}} disabled={!p.selectable} onPress={onPress}
 style={({pressed})=>({width:"100%",height:h,minHeight:h,flexShrink:0,flexDirection:"row",alignItems:"stretch",padding:9,gap:9,borderWidth:1,borderColor:p.outOfStock?C.red:pressed?C.greenMid:C.border,borderRadius:C.radiusCard,backgroundColor:pressed?C.pale:C.white,opacity:!p.selectable&&!p.outOfStock?0.65:1,elevation:1})}>
 {p.imageUri?<View style={{width:imageWidth,flexShrink:0,alignSelf:"stretch",justifyContent:"center",backgroundColor:C.surfaceAlt,borderRadius:C.radiusImage,borderWidth:1,borderColor:C.border,padding:3,overflow:"hidden"}}><Image source={{uri:p.imageUri}} resizeMode="contain" style={{width:"100%",height:"100%"}}/></View>:null}
 <View style={{flex:1,minWidth:0,gap:4,justifyContent:"space-between"}}>
 <View style={{gap:3}}>
 <Text numberOfLines={1} style={{fontSize:UI_TYPE.caption,fontWeight:"700",color:C.muted}}>{p.category}</Text>
 <Text numberOfLines={2} style={{minHeight:nameHeight,fontSize:15,lineHeight:20,fontWeight:"800",color:C.text}}>{p.name}</Text>
 <View style={{alignSelf:"flex-start",maxWidth:"100%",paddingHorizontal:6,paddingVertical:3,borderRadius:C.radiusBadge,backgroundColor:stockBg}}><Text numberOfLines={2} style={{fontSize:UI_TYPE.caption,fontWeight:"800",color:stockColor}}>{p.outOfStock?"Out of stock":p.stockLabel+(p.lowStock?" · Low":"")}</Text></View>
 </View>
 <View style={{gap:2,minWidth:0}}>
 <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{fontSize:UI_TYPE.price,fontWeight:"900",color:C.green,fontVariant:["tabular-nums"]}}>{p.priceLabel}<Text style={{fontSize:UI_TYPE.caption,color:C.muted,fontWeight:"600"}}>{p.priceUnit}</Text></Text>
 {p.secondaryPriceLabel?<Text numberOfLines={1} style={{fontSize:UI_TYPE.caption,color:C.muted}}>{p.secondaryPriceLabel}</Text>:null}
 </View>
 </View>
 </Pressable>;
}

export function CatalogListRow({p,onPress}:{p:CatalogPresentation;onPress:()=>void}){
 const {colors:C}=useTheme();
 return <Pressable accessibilityRole="button" accessibilityLabel={p.name+", "+p.priceLabel+p.priceUnit+", "+(p.outOfStock?"out of stock":p.stockLabel+" available")} accessibilityState={{disabled:!p.selectable}} disabled={!p.selectable} onPress={onPress} style={({pressed})=>({flexDirection:"row",alignItems:"center",gap:10,padding:10,minHeight:66,borderRadius:C.radiusCard,borderWidth:1,borderColor:p.outOfStock?C.red:pressed?C.greenMid:C.border,backgroundColor:pressed?C.pale:C.white,opacity:!p.selectable&&!p.outOfStock?0.65:1})}>
 {p.imageUri?<Image source={{uri:p.imageUri}} resizeMode="cover" style={{width:42,height:42,borderRadius:C.radiusImage}}/>:null}
 <View style={{flex:1,minWidth:0,gap:3}}><Text numberOfLines={2} style={{color:C.text,fontSize:15,fontWeight:"800"}}>{p.name}</Text><Text numberOfLines={1} style={{color:C.muted,fontSize:UI_TYPE.caption}}>{p.sku} · {p.category}</Text><Text style={{fontSize:13,fontWeight:"700",color:p.outOfStock?C.red:p.lowStock?C.warning:C.success}}>{p.outOfStock?"Out of stock":p.stockLabel+(p.lowStock?" · Low stock":" available")}</Text></View>
 <View style={{alignItems:"flex-end",maxWidth:"48%",flexShrink:1,gap:3}}><Text adjustsFontSizeToFit minimumFontScale={0.8} numberOfLines={1} style={{color:C.green,fontSize:UI_TYPE.price,fontWeight:"900",fontVariant:["tabular-nums"]}}>{p.priceLabel}<Text style={{fontSize:UI_TYPE.caption,color:C.muted}}>{p.priceUnit}</Text></Text>{p.secondaryPriceLabel?<Text numberOfLines={1} style={{fontSize:UI_TYPE.caption,color:C.muted}}>{p.secondaryPriceLabel}</Text>:null}</View>
 </Pressable>;
}
