import React,{useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {shareRetailTemplate} from "./catalog-file";
import {pickRetailInventory,exportRetailInventory} from "./retail-inventory-csv";
import type {CanonicalSession} from "../../db/canonical-session";
import type {OperationalProduct} from "../../db/operational-catalog";
export function RetailCsvDialog({session,items,onClose,onSaved}:{session:CanonicalSession;items:OperationalProduct[];onClose:()=>void;onSaved:()=>Promise<void>}){
 const {colors:C}=useTheme();const [preview,setPreview]=useState<Awaited<ReturnType<typeof pickRetailInventory>>>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");const lock=useRef(false);
 async function run(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError("");try{await fn();}catch(e){setError(String(e));}finally{lock.current=false;setBusy(false);}}
 return <Modal visible transparent animationType="fade" onRequestClose={()=>{if(!lock.current)onClose();}}><View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0008"}}><ScrollView style={{width:"100%",maxWidth:620,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal}} contentContainerStyle={{padding:14,gap:8}}>
 <Text style={{fontSize:18,fontWeight:"900",color:C.text}}>Import / Export CSV</Text>
 <Text style={{color:C.muted}}>CSV contains piece prices and stock counts only. Existing pack options and images are retained on update. Use JSON backup for complete recovery.</Text>
 <Button compact secondary label="Download template" disabled={busy} onPress={()=>void run(shareRetailTemplate)}/><Button compact secondary label="Export inventory" disabled={busy} onPress={()=>void run(()=>exportRetailInventory(items))}/>
 <Button compact label="Bulk add products" disabled={busy} onPress={()=>void run(async()=>{setPreview(null);setPreview(await pickRetailInventory("add"));})}/><Button compact secondary label="Update existing products" disabled={busy} onPress={()=>void run(async()=>{setPreview(null);setPreview(await pickRetailInventory("update"));})}/>
 {preview?<View style={{gap:6,borderWidth:1,borderColor:C.border,borderRadius:C.radiusCard,padding:10}}><Text style={{color:C.text,fontWeight:"800"}}>{preview.name} · {preview.products.length} products</Text><Text style={{color:C.warning}}>{preview.mode==="update"?"Stock values replace current counts by SKU. Every difference is recorded in Activity.":"All SKUs must be new. Duplicate SKU cancels the entire import."}</Text>{preview.products.slice(0,10).map(p=><Text key={p.sku} style={{color:C.text}}>{p.sku} · {p.name} · {p.stockPieces} pcs · ₱{(p.unitPriceCentavos/100).toFixed(2)}</Text>)}<Button compact label={preview.mode==="update"?"Confirm stock and price update":"Confirm bulk add"} disabled={busy} onPress={()=>void run(async()=>{await session.inventory.importRetail(session.businessId,preview.products,preview.mode);setPreview(null);await onSaved();onClose();})}/></View>:null}
 {error?<Text accessibilityRole="alert" style={{color:C.red}}>{error}</Text>:null}<Button compact secondary label="Close" disabled={busy} onPress={onClose}/></ScrollView></View></Modal>;
}
