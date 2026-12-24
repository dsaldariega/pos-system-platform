import React,{useState} from "react";
import {Image,View} from "react-native";
import {useTheme} from "../context/theme";
import {catalogThumbnailKind,type ThumbnailKind} from "../features/pos/catalog-thumbnail";
const illustrations:Record<ThumbnailKind,number>={
 placeholder:require("../../assets/catalog/placeholder.png"),
 feed:require("../../assets/catalog/feed.png"),
 farm:require("../../assets/catalog/farm.png"),
 grocery:require("../../assets/catalog/grocery.png"),
 drink:require("../../assets/catalog/drink.png"),
 coffee:require("../../assets/catalog/coffee.png"),
 household:require("../../assets/catalog/household.png"),
 care:require("../../assets/catalog/care.png"),
 meal:require("../../assets/catalog/meal.png"),
 snack:require("../../assets/catalog/snack.png"),
 dessert:require("../../assets/catalog/dessert.png"),
};
export function CatalogThumbnail({uri,category,sample=false,width,fullHeight=false}:{uri:string|null;category:string;sample?:boolean;width:number;fullHeight?:boolean}){
 const {colors:C}=useTheme(),[failedUri,setFailedUri]=useState<string|null>(null);
 const hasPhoto=!!uri&&failedUri!==uri;
 const source=hasPhoto?{uri:uri!}:illustrations[catalogThumbnailKind(category,sample)];
 return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width,flexShrink:0,...(fullHeight?{alignSelf:"stretch" as const}:{height:width}),justifyContent:"center",backgroundColor:C.surfaceAlt,borderRadius:C.radiusImage,borderWidth:1,borderColor:C.border,padding:3,overflow:"hidden"}}>
 <Image key={hasPhoto?uri!:"illustration:"+catalogThumbnailKind(category,sample)} source={source} resizeMode="contain" style={{width:"100%",height:"100%"}} onError={hasPhoto?()=>setFailedUri(uri):undefined}/>
 </View>;
}
