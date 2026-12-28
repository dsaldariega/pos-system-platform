import React from "react";
import {Modal,ScrollView,Text,View,useWindowDimensions} from "react-native";
import {Button,DialogBackdrop} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {UI_TYPE} from "../../theme/ui-metrics";
import type {ActivityRow} from "../../db/history-query";
import {activityDetailColumns,activityDetailFields,formatActivityKind} from "../pos/activity-presentation";
import {formatPhilippineDateTime} from "../pos/report-period";

/** Read-only record details. Use natural height for short records, scroll for longer ones. */
export function ActivityDetailsDialog({row,onClose}:{row:ActivityRow;onClose:()=>void}){
 const {colors:C}=useTheme(),{width,height,fontScale}=useWindowDimensions();
 const short=height<480,padding=short?14:20,modalWidth=Math.min(960,Math.max(0,width-24)),innerWidth=modalWidth-2*padding;
 const {values,details}=activityDetailFields(row);
 const columns=activityDetailColumns(innerWidth,fontScale,values.length),metadataWide=innerWidth/Math.max(1,fontScale)>=460;
 const labelStyle={fontSize:UI_TYPE.caption,fontWeight:"700" as const,color:C.muted};
 const valueStyle={fontSize:UI_TYPE.body,color:C.text};
 return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
 <View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0009"}}>
 <DialogBackdrop onClose={onClose}/>
 <View style={{width:"100%",maxWidth:960,maxHeight:"100%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal,padding,gap:short?8:12}}>
 <View style={{flexDirection:"row",alignItems:"center",gap:12,borderBottomWidth:1,borderColor:C.border,paddingBottom:8}}>
 <Text accessibilityRole="header" style={{flex:1,minWidth:0,fontSize:UI_TYPE.heading,fontWeight:"900",color:C.text}}>Activity Details</Text>
 <Button compact secondary label="Close" onPress={onClose}/>
 </View>
 <ScrollView style={{flexShrink:1,minHeight:0}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:short?10:14,paddingBottom:4}}>
 <View style={{gap:4}}>
 <Text style={labelStyle}>{formatActivityKind(row.kind)}</Text>
 <Text selectable style={{fontSize:UI_TYPE.emphasis,fontWeight:"800",color:C.text}}>{row.name||"—"}</Text>
 </View>
 <View style={{flexDirection:metadataWide?"row":"column",gap:metadataWide?16:8}}>
 <View style={{flex:metadataWide?1:undefined,minWidth:0,gap:3}}><Text style={labelStyle}>Date / Time</Text><Text selectable style={valueStyle}>{formatPhilippineDateTime(row.created_at)}</Text></View>
 <View style={{flex:metadataWide?1:undefined,minWidth:0,gap:3}}><Text style={labelStyle}>Reference</Text><Text selectable style={valueStyle}>{row.reference||"—"}</Text></View>
 </View>
 {values.length?<View style={{backgroundColor:C.surfaceAlt,borderWidth:1,borderColor:C.border,borderRadius:C.radiusCard,padding:12,gap:12}}>
 {Array.from({length:Math.ceil(values.length/columns)},(_,index)=><View key={index} style={{flexDirection:"row",alignItems:"stretch",gap:12}}>
 {values.slice(index*columns,(index+1)*columns).map(v=><View key={v.label} style={{flex:1,minWidth:0,gap:4}}><Text style={labelStyle}>{v.label}</Text><Text selectable style={{fontSize:UI_TYPE.emphasis,fontWeight:"700",color:C.text}}>{v.value}</Text></View>)}
 </View>)}
 </View>:null}
 {details?<View style={{gap:4}}><Text style={labelStyle}>Details</Text><Text selectable style={valueStyle}>{details}</Text></View>:null}
 </ScrollView>
 </View></View></Modal>;
}
