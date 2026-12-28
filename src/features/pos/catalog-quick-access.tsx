import React,{useState} from "react";
import {FlatList,Modal,Text,View,useWindowDimensions} from "react-native";
import {Button,DialogBackdrop,FilterDropdown,Input} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {TOUCH_TARGET,UI_TYPE} from "../../theme/ui-metrics";
import type {useQuickAccess} from "./use-quick-access";
type Item={id:number;name:string;sku:string;category:string};
type Quick=ReturnType<typeof useQuickAccess>;
const choices=[{label:"All products",shortLabel:"All",value:"all"},{label:"Recently sold",shortLabel:"Recent",value:"recent"},{label:"Favorites",value:"favorites"},{label:"Manage favorites…",value:"manage"}];
export function CatalogQuickAccess({items,quick,disabled=false}:{items:readonly Item[];quick:Quick;disabled?:boolean}){
 const {colors:C}=useTheme(),{height}=useWindowDimensions(),[search,setSearch]=useState("");
 const favorites=new Set(quick.data.favorites);
 const visible=items.filter(p=>(p.name+" "+p.sku+" "+p.category).toLowerCase().includes(search.trim().toLowerCase()));
 function close(){if(!quick.busy)quick.setManageOpen(false);}
 return <>
 <FilterDropdown label="Show" disabled={disabled||quick.busy} value={quick.mode} options={choices} onSelect={v=>{
  if(disabled)return;
  if(v==="manage"){setSearch("");quick.setManageOpen(true);}
  else if(v==="all"||v==="recent"||v==="favorites")quick.setMode(v);
 }}/>
 <Modal visible={quick.manageOpen} transparent animationType="fade" onRequestClose={close}>
 <View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0009"}}><DialogBackdrop onClose={close}/>
 <View style={{alignSelf:"center",width:"100%",maxWidth:640,height:Math.min(620,Math.round(height*0.9)),backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:10}}>
 <View style={{flexDirection:"row",alignItems:"center",gap:8}}><View style={{flex:1,gap:3}}><Text style={{fontSize:UI_TYPE.heading,fontWeight:"900",color:C.text}}>Manage favorites</Text><Text style={{color:C.muted,fontSize:UI_TYPE.caption}}>{favorites.size} saved · This business only</Text></View><Button compact secondary label="Done" disabled={quick.busy} onPress={close}/></View>
 <Input value={search} onChangeText={setSearch} placeholder="Find product by name or SKU"/>
 {quick.error?<View style={{flexDirection:"row",alignItems:"center",gap:8}}><Text style={{flex:1,color:C.red}}>{quick.error}</Text><Button compact secondary label="Retry" onPress={quick.retry}/></View>:null}
 <FlatList style={{flex:1,minHeight:0}} keyboardShouldPersistTaps="handled" data={visible} keyExtractor={p=>String(p.id)} ListEmptyComponent={<Text style={{color:C.muted,padding:12}}>No matching products.</Text>} renderItem={({item})=>{
  const selected=favorites.has(item.id);
  return <View style={{flexDirection:"row",alignItems:"center",gap:8,paddingVertical:6,minHeight:TOUCH_TARGET+10,borderBottomWidth:1,borderBottomColor:C.border}}>
   <View style={{flex:1,minWidth:0,gap:3}}><Text style={{color:C.text,fontSize:UI_TYPE.body,fontWeight:"800"}}>{selected?"★ ":""}{item.name}</Text><Text style={{color:C.muted,fontSize:UI_TYPE.caption}}>{item.sku} · {item.category}</Text></View>
   <Button compact secondary={selected} label={selected?"Remove":"Favorite"} accessibilityLabel={(selected?"Remove favorite ":"Mark favorite ")+item.name} disabled={disabled||quick.busy||quick.loading} onPress={()=>void quick.toggle(item.id,!selected)}/>
  </View>;
 }}/>
 </View></View></Modal>
 </>;
}
export function QuickAccessEmpty({quick}:{quick:Quick}){
 const {colors:C}=useTheme();
 if(quick.mode==="all")return null;
 return <View style={{padding:16,alignItems:"center",gap:8}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{quick.loading?"Loading shortcuts…":quick.error?"Shortcuts unavailable":quick.mode==="favorites"?"No matching favorites":"No matching recent products"}</Text><Text style={{textAlign:"center",color:C.muted,fontSize:UI_TYPE.caption}}>{quick.error|| (quick.mode==="favorites"?"Use Show → Manage favorites to save frequently sold products.":"Completed sales appear here. Try clearing search or category filters.")}</Text>{quick.error?<Button compact secondary label="Retry" onPress={quick.retry}/>:<Button compact secondary label="Show all products" onPress={()=>quick.setMode("all")}/>}</View>;
}
