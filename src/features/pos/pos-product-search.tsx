import React,{useEffect,useRef,useState} from "react";
import {Keyboard,Text,TextInput,View} from "react-native";
import {Button} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {TOUCH_TARGET,UI_TYPE} from "../../theme/ui-metrics";
import {findBarcodeProduct,type ProductSelectionResult} from "./barcode-lookup";

type Props<T>={products:readonly T[];value:string;onChange:(value:string)=>void;onSelect:(product:T)=>ProductSelectionResult;disabled?:boolean;barcodeEnabled?:boolean};
/** Keyboard-wedge scanners must terminate each scan with Enter. No camera or global key listener. */
export function PosProductSearch<T extends {sku:string;barcodes?:readonly string[]}>({products,value,onChange,onSelect,disabled=false,barcodeEnabled=true}:Props<T>){
 const {colors:C}=useTheme();
 const input=useRef<React.ComponentRef<typeof TextInput>>(null),buffer=useRef(value);
 const [scanMode,setScanMode]=useState(false),[notice,setNotice]=useState("");
 const focusRequested=useRef(false);
 useEffect(()=>{buffer.current=value;},[value]);
 useEffect(()=>{
  if(disabled||!barcodeEnabled){focusRequested.current=false;input.current?.blur();setScanMode(false);setNotice("");}
 },[disabled,barcodeEnabled]);
 useEffect(()=>{
  if(focusRequested.current&&!disabled){focusRequested.current=false;input.current?.focus();}
 },[scanMode,disabled]);
 function clear(){buffer.current="";input.current?.clear();onChange("");}
 function toggleScanner(){
  if(disabled)return;
  input.current?.blur();
  setNotice("");
  clear();
  if(scanMode){focusRequested.current=false;setScanMode(false);return;}
  Keyboard.dismiss();
  focusRequested.current=true;
  setScanMode(true);
 }
 function submit(raw:string){
  if(disabled||!barcodeEnabled||!raw.trim()||raw!==buffer.current)return;
  const match=findBarcodeProduct(products,raw);
  if(match.status!=="matched"){
   setNotice(match.status==="ambiguous"?"Multiple products share this code. Select the correct product manually.":"No exact SKU or barcode match. Check the code or select a product from the results.");
   if(scanMode)clear();
   return;
  }
  // Consume the current input before selecting; repeated native submit events for
  // the same buffered text cannot add a second item. A new scan can add again.
  buffer.current="";
  const result=onSelect(match.product);
  if(result==="rejected"){
   setNotice("Product could not be selected. Check the order, available stock or selling options.");
   if(scanMode)clear();else buffer.current=raw;
   return;
  }
  clear();
  setNotice("");
  if(result==="options"||!scanMode){input.current?.blur();Keyboard.dismiss();setScanMode(false);}
 }
 return <View style={{flex:1,minWidth:0,gap:4}}>
  <View style={{flexDirection:"row",alignItems:"center",gap:6}}>
   <TextInput ref={input} value={value} onChangeText={v=>{buffer.current=v;onChange(v);setNotice("");}} editable={!disabled}
    accessibilityLabel={scanMode?"Scan product barcode or SKU":"Search products or enter exact barcode or SKU"}
    placeholder={!barcodeEnabled?"Search name or SKU":scanMode?"Scan barcode + Enter":"Search name, SKU or barcode"} placeholderTextColor={C.muted}
    autoCorrect={false} autoCapitalize="none" returnKeyType="search" submitBehavior="submit"
    showSoftInputOnFocus={!scanMode} onSubmitEditing={e=>submit(e.nativeEvent.text)}
    style={{flex:1,minWidth:0,minHeight:TOUCH_TARGET,paddingHorizontal:12,paddingVertical:9,borderWidth:1,borderColor:scanMode?C.greenMid:C.border,borderRadius:C.radiusControl,backgroundColor:scanMode?C.pale:C.surfaceAlt,color:C.text,fontSize:UI_TYPE.body,opacity:disabled?0.6:1}}/>
   {barcodeEnabled?<Button compact secondary={!scanMode} label={scanMode?"Stop":"Scan"} accessibilityLabel={scanMode?"Stop barcode scanning":"Enable keyboard barcode scanner"} disabled={disabled} onPress={toggleScanner}/>:null}
  </View>
  {notice?<Text accessibilityLiveRegion="polite" style={{color:C.warning,fontSize:UI_TYPE.caption}}>{notice}</Text>:null}
 </View>;
}
