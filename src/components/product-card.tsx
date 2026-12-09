import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import type { Product } from '@/types';
import { useTheme } from '@/context/theme';
export function ProductCard({ p, onPress }: { p: Product; onPress: () => void }) {
 const { colors: C } = useTheme();
 const out = p.stock_qty <= 0;
 const low = !out && p.stock_qty <= p.low_stock_threshold;
 const stockColor = out ? C.red : low ? C.warning : C.success;
 const stockBg = out ? C.redBg : low ? C.warningBg : C.successBg;
 return <Pressable accessibilityRole="button" accessibilityLabel={p.name+(out?', out of stock':', '+p.stock_qty.toFixed(2)+' kilograms available')} accessibilityState={{disabled:out}} disabled={out} onPress={onPress} style={({pressed})=>({flex:1,minHeight:112,paddingHorizontal:9,paddingVertical:8,backgroundColor:C.surfaceAlt,borderRadius:C.radiusCard,borderWidth:1,borderColor:out?C.red:C.border,opacity:pressed?0.86:1,flexDirection:'row',alignItems:'stretch',justifyContent:'space-between',gap:7,overflow:'hidden'})}>
  <View style={{flex:1,minWidth:0,justifyContent:'space-between'}}>
   <View><Text numberOfLines={1} style={{fontSize:8.5,fontWeight:'800',textTransform:'uppercase',color:C.greenMid,letterSpacing:0.25}}>{p.category}</Text><Text numberOfLines={2} style={{fontSize:11.5,lineHeight:14,fontWeight:'700',color:C.text,marginTop:2}}>{p.name}</Text></View>
   <View><View style={{alignSelf:'flex-start',paddingHorizontal:5,paddingVertical:2,borderRadius:C.radiusBadge,backgroundColor:stockBg}}><Text style={{fontSize:9.5,fontWeight:low||out?'800':'600',color:stockColor}}>{out?'0.00 kg':p.stock_qty.toFixed(2)+' kg'}</Text></View><Text style={{fontSize:12.5,fontWeight:'800',color:C.greenMid,marginTop:2}}>₱{p.price_per_kg.toFixed(2)}<Text style={{fontSize:9.5,fontWeight:'500',color:C.muted}}>/kg</Text></Text><Text style={{fontSize:9.5,color:C.muted}}>₱{p.sack_price.toFixed(2)} / sack</Text></View>
  </View>
  <View style={{width:'46%',minHeight:96,alignSelf:'stretch',flexShrink:0,borderRadius:C.radiusImage,borderWidth:1,borderColor:C.border,overflow:'hidden',backgroundColor:C.surfaceAlt,alignItems:'center',justifyContent:'center'}}>{p.image_uri?<Image source={{uri:p.image_uri}} resizeMode="cover" style={{width:'100%',height:'100%'}}/>:<Text style={{fontSize:10,fontWeight:'800',color:C.muted}}>N/A</Text>}</View>
  {out&&<View pointerEvents="none" style={{position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:C.modeOverlay,alignItems:'center',justifyContent:'center'}}><Text style={{color:C.red,backgroundColor:C.redBg,borderColor:C.red,borderWidth:1,borderRadius:C.radiusBadge,paddingHorizontal:8,paddingVertical:4,fontSize:10,fontWeight:'800'}}>OUT OF STOCK</Text></View>}
 </Pressable>;
}