import React from "react";
import {Text,View} from "react-native";
import {Button} from "../../components/ui";
import {useTheme} from "../../context/theme";
export function CartUndoNotice({name,onUndo,disabled=false}:{name:string|null;onUndo:()=>void;disabled?:boolean}){
 const {colors:C}=useTheme();
 if(!name||disabled)return null;
 return <View style={{flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:8,paddingVertical:4,borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl,backgroundColor:C.surfaceAlt,flexShrink:0}}>
 <Text accessibilityLiveRegion="polite" style={{flex:1,minWidth:0,fontSize:13,color:C.text}} numberOfLines={2}>{name} removed</Text>
 <Button compact secondary label="Undo" accessibilityLabel={"Undo removal of "+name} onPress={onUndo}/>
 </View>;
}
