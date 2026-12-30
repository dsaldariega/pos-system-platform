import {numberRule,type FieldRule} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import React,{useEffect,useMemo,useRef,useState} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,DialogBackdrop,Input} from "../../components/ui";
import {useTheme} from "../../context/theme";
import {formatStock,stockScale,stockLabel} from "../../domain/selling";
import {planProduction,type Recipe} from "../../domain/preparation";
import {sellableStock,type OperationalProduct} from "../../db/operational-catalog";
import type {CanonicalSession} from "../../db/canonical-session";
import {parseScaledInput} from "../pos/quantity-input";
import {localDateKey,validDateKey} from "../pos/report-period";

type Props={product:OperationalProduct;items:readonly OperationalProduct[];session:CanonicalSession;onClose:()=>void;onProduced:()=>Promise<void>};
type DraftRow={productId:number;quantity:string};
export function RecipeProductionDialog({product,items,session,onClose,onProduced}:Props){
 const {colors:C}=useTheme(),lock=useRef(false);
 const [loaded,setLoaded]=useState(false),[madeToOrder,setMadeToOrder]=useState(product.madeToOrder??false),[savedMode,setSavedMode]=useState(product.madeToOrder??false);
 const [saved,setSaved]=useState<Recipe|null>(null),[rows,setRows]=useState<DraftRow[]>([]);
 const [mode,setMode]=useState<"recipe"|"produce">("recipe"),[loading,setLoading]=useState(true),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [query,setQuery]=useState(""),[quantity,setQuantity]=useState("1"),[batch,setBatch]=useState(""),[expiry,setExpiry]=useState(""),[review,setReview]=useState(false);
 const byId=useMemo(()=>new Map(items.map(p=>[p.id,p])),[items]);
 const candidates=useMemo(()=>items.filter(p=>p.id!==product.id&&(!madeToOrder||p.ingredientOnly)&&!rows.some(r=>r.productId===p.id)&&(p.name+" "+p.sku).toLowerCase().includes(query.trim().toLowerCase())).slice(0,30),[items,product.id,rows,query,madeToOrder]);
 useEffect(()=>{let active=true;setLoading(true);setLoaded(false);setError("");
  session.preparation(product.id).then(config=>{if(!active)return;setSaved(config.recipe);setMadeToOrder(config.madeToOrder);setSavedMode(config.madeToOrder);setRows(config.recipe?.ingredients.map(i=>({productId:i.productId,quantity:String(i.quantity/stockScale(byId.get(i.productId)?.stockUnit??"piece"))}))??[]);setLoaded(true);setLoading(false);}).catch(e=>{if(active){setError(e instanceof Error?e.message:String(e));setLoading(false);}});
  return()=>{active=false;};
 },[session,product.id,attempt,byId]);
 function close(){if(!lock.current)onClose();}
 function changeMode(next:"recipe"|"produce"){
  if(lock.current)return;setMode(next);setReview(false);setSubmitted(false);setError("");
 }
 function buildRecipe():Recipe|null{
  if(!rows.length)return null;
  return {ingredients:rows.map(row=>{const p=byId.get(row.productId);if(!p)throw Error("Replace the unavailable ingredient.");return {productId:p.id,quantity:parseScaledInput(row.quantity,stockScale(p.stockUnit))};})};
 }
 const [submitted,setSubmitted]=useState(false);
 async function saveRecipe(){setSubmitted(true);
  if(lock.current)return;lock.current=true;setBusy(true);setError("");
  try{const next=buildRecipe();await session.inventory.saveRecipe(session.businessId,product.id,next,madeToOrder);setSaved(next);setSavedMode(madeToOrder);setReview(false);await onProduced();onClose();}
  catch(e){setError(e instanceof Error?e.message:String(e));}finally{lock.current=false;setBusy(false);}
 }
 let plan:ReturnType<typeof planProduction>|null=null;
 try{if(saved)plan=planProduction(product.id,saved,parseScaledInput(quantity,1));}catch{/* invalid quantity remains editable */}
 const today=localDateKey(new Date());
 const available=(p:OperationalProduct)=>p.lots===undefined&&p.expiryDate&&p.expiryDate<today?0:sellableStock(p,today);
 const sufficient=!!plan&&plan.ingredients.every(i=>{const p=byId.get(i.productId);return !!p&&available(p)>=i.quantity;});
 function validateRun(){
  if(!plan||!sufficient)throw Error("Enter a supported production quantity and ensure sufficient eligible ingredients.");
  if(product.lots!==undefined){
   if(!batch.trim())throw Error("Enter the finished-product batch number.");
   if(expiry.trim()&&(!validDateKey(expiry.trim())||expiry.trim()<today))throw Error("Enter a valid current or future expiry date.");
  }
  return plan;
 }
 function preview(){setSubmitted(true);try{validateRun();setError("");setReview(true);}catch(e){setError(e instanceof Error?e.message:String(e));}}
 async function produce(){
  if(lock.current||!review)return;lock.current=true;setBusy(true);setError("");
  try{const run=validateRun();await session.inventory.produce(session.businessId,product.id,run.quantity,product.lots!==undefined?{number:batch.trim(),expiry:expiry.trim()||null}:undefined);}
  catch(e){setError(e instanceof Error?e.message:String(e));lock.current=false;setBusy(false);setReview(false);return;}
  // A successful write must not become retryable because the subsequent UI refresh failed.
  try{await onProduced();}finally{onClose();lock.current=false;setBusy(false);}
 }
 const field=(label:string,value:string,onChangeText:(v:string)=>void,keyboardType:"default"|"number-pad"|"decimal-pad"="default")=>{const search=label==="Find ingredient by product or SKU",rule:FieldRule|undefined=search?undefined:keyboardType==="number-pad"?numberRule(label,1):keyboardType==="decimal-pad"?numberRule(label,1000):label.startsWith("Expiry")?{kind:"date",label,min:today,trim:true}:{kind:"identifier",label,required:true};return <Input rule={rule} label={search?label:undefined} inputKind={search?"search":undefined} submitted={submitted} editable={!busy&&!review} value={value} onChangeText={v=>{if(!lock.current&&!review)onChangeText(v);}}/>;};
 return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={{flex:1,justifyContent:"center",backgroundColor:"#0009",padding:12}}><DialogBackdrop onClose={close}/><View style={{width:"100%",maxWidth:760,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal,padding:14,gap:10}}>
 <Text accessibilityRole="header" style={{color:C.text,fontSize:UI_TYPE.heading,fontWeight:"900"}}>Recipe and production</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{product.name} · Finished stock: {formatStock(product.stockQuantity,product.stockUnit)}</Text>
 <View style={{flexDirection:"row",gap:8}}><Button compact secondary={mode!=="recipe"} label="Recipe" disabled={busy||loading||!loaded||review} onPress={()=>changeMode("recipe")}/><Button compact secondary={mode!=="produce"} label="Production" disabled={busy||loading||!loaded||!saved||savedMode||review} onPress={()=>changeMode("produce")}/></View>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:10}}>
 {loading?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Loading recipe...</Text>:!loaded?<Button compact secondary label="Retry loading" onPress={()=>setAttempt(v=>v+1)}/>:mode==="recipe"?<>
 <Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Preparation method</Text><View style={{flexDirection:"row",gap:8}}><Button compact secondary={madeToOrder} label="Prepared stock" disabled={busy} onPress={()=>setMadeToOrder(false)}/><Button compact secondary={!madeToOrder} label="Made to order" disabled={busy} onPress={()=>setMadeToOrder(true)}/></View><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{madeToOrder?"Ingredients are deducted at checkout. Requires zero finished stock, no finished batches and ingredient-only recipe items.":"Ingredients are deducted during batch production."}</Text>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Specify the ingredient quantity required for one finished item. Ingredients are existing stock items. Save the recipe before recording production.</Text>
 {rows.map(row=>{const p=byId.get(row.productId);return <View key={row.productId} style={{gap:6,padding:8,borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{p?.name??"Unavailable ingredient #"+row.productId}</Text>{p?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Eligible stock: {formatStock(available(p),p.stockUnit)}</Text>:null}{field("Quantity per finished item ("+(p?stockLabel(p.stockUnit):"unknown unit")+")",row.quantity,v=>setRows(old=>old.map(x=>x.productId===row.productId?{...x,quantity:v}:x)),p?.stockUnit==="piece"?"number-pad":"decimal-pad")}<Button compact secondary label="Remove ingredient" disabled={busy} onPress={()=>setRows(old=>old.filter(x=>x.productId!==row.productId))}/></View>;})}
 {field("Find ingredient by product or SKU",query,setQuery)}
 {candidates.map(p=><View key={p.id} style={{flexDirection:"row",alignItems:"center",gap:8}}><View style={{flex:1}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{p.name}</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{p.sku} · {formatStock(available(p),p.stockUnit)}</Text></View><Button compact secondary label="Add" disabled={busy||rows.length>=100} onPress={()=>setRows(old=>[...old,{productId:p.id,quantity:""}])}/></View>)}
 {!candidates.length?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>No matching ingredients.</Text>:null}
 </>:<>
 <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Production consumes ingredients and creates finished stock. Checkout later deducts only finished stock, not the recipe again.</Text>
 {field("Finished items to produce",quantity,setQuantity,"number-pad")}
 {product.lots!==undefined?<>{field("Finished batch number",batch,setBatch)}{field("Expiry YYYY-MM-DD (optional)",expiry,setExpiry)}</>:null}
 {plan?.ingredients.map(i=>{const p=byId.get(i.productId),ok=!!p&&available(p)>=i.quantity;return <View key={i.productId} style={{flexDirection:"row",alignItems:"center",gap:8,paddingVertical:6,borderBottomWidth:1,borderBottomColor:C.border}}><View style={{flex:1}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{p?.name??"Unavailable ingredient"}</Text>{p?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Available: {formatStock(available(p),p.stockUnit)}</Text>:null}</View><Text style={{fontSize:UI_TYPE.body,color:ok?C.success:C.red,fontWeight:"800"}}>{p?formatStock(i.quantity,p.stockUnit):"Unavailable"}</Text></View>;})}
 {review?<Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Confirm production of {plan?.quantity} finished items? Ingredient deductions and finished stock will be recorded together.</Text>:null}
 </>}
 {error?<Text accessibilityRole="alert" style={{fontSize:UI_TYPE.body,color:C.red}}>{error}</Text>:null}</ScrollView>
 <View style={{flexDirection:"row",justifyContent:"flex-end",flexWrap:"wrap",gap:8}}><Button compact secondary label="Close" disabled={busy} onPress={close}/>{loaded&&!loading?(mode==="recipe"?<Button compact label={busy?"Saving...":rows.length?"Save recipe":"Clear recipe"} disabled={busy} onPress={()=>void saveRecipe()}/>:review?<><Button compact secondary label="Back" disabled={busy} onPress={()=>setReview(false)}/><Button compact label={busy?"Recording...":"Confirm production"} disabled={busy||!sufficient} onPress={()=>void produce()}/></>:<Button compact label="Review production" disabled={busy} onPress={preview}/>):null}</View>
 </View></View></Modal>;
}
