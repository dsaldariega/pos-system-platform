import {RetailCsvDialog} from "../features/inventory/retail-csv-dialog";
import {OperationalNavigation,OPERATIONAL_TITLES,type OperationalTab} from "../components/operational-navigation";
import {CanonicalDashboardScreen} from "./canonical-dashboard-screen";
import {SettingsModal} from "../features/settings/settings-modal";
import {AppearanceModal} from "../features/appearance/appearance-modal";
import {saveAppearance,savePosLayout} from "../db/business-repository";
import type {BusinessDefinition} from "../business/types";
import {StockAdjustmentDialog} from "../features/inventory/stock-adjustment-dialog";
import {CanonicalReportsScreen} from "./canonical-reports-screen";
import {DataTable} from "../components/data-table";
import React,{useEffect,useRef,useState} from "react";
import {Alert,FlatList,ScrollView,Text,View,useWindowDimensions} from "react-native";
import {Button,Input,Panel,TablePanel,FilterDropdown} from "../components/ui";
import {CatalogCard,CatalogListRow} from "../components/product-card";
import {useTheme} from "../context/theme";
import type {CanonicalSession} from "../db/canonical-session";
import type {OperationalProduct} from "../db/operational-catalog";
import {presentCanonicalProduct} from "../features/pos/catalog-presentation";
import {canonicalTotal,checkoutLines,directSellingOption,addCanonicalPieces,setCanonicalPieceQuantity,remainingCanonicalStock,type CanonicalCartLine} from "../features/pos/canonical-cart";
import {SellingOptionDialog} from "../features/pos/selling-option-dialog";
import {RetailProductDialog} from "../features/inventory/retail-product-dialog";
import {parseScaledInput} from "../features/pos/quantity-input";
const money=(n:number)=>"₱"+(n/100).toFixed(2);
/** Staged Retail screen: host must supply isolated session and durable pending-request lifecycle before activation. */
export function CanonicalPosScreen({session,newRequestId,business,restart,refreshProfile}:{session:CanonicalSession;newRequestId:()=>Promise<string>;business:BusinessDefinition;restart:()=>void;refreshProfile:()=>Promise<void>}){
 const {colors:C,setAppearance,appearance:currentAppearance,mode}=useTheme(),{width}=useWindowDimensions();
 const [items,setItems]=useState<OperationalProduct[]>([]),[cart,setCart]=useState<CanonicalCartLine[]>([]),[selected,setSelected]=useState<OperationalProduct|null>(null),[edit,setEdit]=useState<OperationalProduct|"new"|null>(null),[search,setSearch]=useState(""),[list,setList]=useState(business.configuration.layoutId==="compact-list"),[tab,setTab]=useState<OperationalTab>("POS"),[tender,setTender]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[blocked,setBlocked]=useState(false);
 const lock=useRef(false),pending=useRef<{id:string;tender:number;lines:ReturnType<typeof checkoutLines>}|null>(null);
 const cartRef=useRef<CanonicalCartLine[]>([]);
 const [initializing,setInitializing]=useState(true);
 const [settings,setSettings]=useState(false),[appearance,setAppearanceOpen]=useState(false);
 const [csvOpen,setCsvOpen]=useState(false),[category,setCategory]=useState("All"),[sort,setSort]=useState("A–Z"),[status,setStatus]=useState("All");
 const [adjust,setAdjust]=useState<OperationalProduct|null>(null);
 const wide=width>900;
 const total=canonicalTotal(cart),columns=list?1:width>=1240?4:width>=1000?3:width<720?1:2;
 async function reload(){setItems(await session.catalog());}
 useEffect(()=>{let active=true;setInitializing(true);Promise.all([session.catalog(),session.pending()]).then(([v,p])=>{if(active){setItems(v);pending.current=p?{id:p.requestId,tender:p.tenderCentavos,lines:[...p.lines]}:null;if(p)setMessage("Unconfirmed checkout recovered. Retry to retrieve or complete the sale.");}}).catch(e=>{if(active){setBlocked(true);setError(String(e));}}).finally(()=>{if(active)setInitializing(false);});return()=>{active=false;};},[session]);
 function changeCart(next:CanonicalCartLine[]){if(!lock.current&&!pending.current&&!blocked&&!initializing){cartRef.current=next;setCart(next);setError("");setMessage("");}}
 function selectProduct(product:OperationalProduct){
  if(frozen||lock.current)return;
  try{const option=directSellingOption(product);if(option){changeCart(addCanonicalPieces(cartRef.current,product,option.id,1));}else{setSelected(product);}}catch(e){setError(String(e));}
 }
 function adjustLine(index:number,delta:number){
  if(frozen||lock.current)return;
  try{const line=cartRef.current[index];if(!line)return;const product=items.find(p=>p.id===line.product.id);if(!product)throw Error("Product unavailable.");changeCart(setCanonicalPieceQuantity(cartRef.current,index,line.quote.inputUnits+delta,product));}catch(e){setError(String(e));}
 }
 function removeLine(index:number){changeCart(cartRef.current.filter((_,i)=>i!==index));}
 function availablePresentation(product:OperationalProduct){return presentCanonicalProduct({...product,stockQuantity:Math.max(0,remainingCanonicalStock(cart,product))});}

 async function submit(){if(lock.current||blocked||initializing||(!cartRef.current.length&&!pending.current))return;lock.current=true;setBusy(true);setError("");try{
  if(!pending.current){const amount=parseScaledInput(tender,100);if(amount<canonicalTotal(cartRef.current))throw Error("Insufficient payment.");pending.current={id:await newRequestId(),tender:amount,lines:checkoutLines(cartRef.current)};}
  const p=pending.current;const request={requestId:p.id,tenderCentavos:p.tender,lines:p.lines};await session.prepare(request);const receipt=await session.checkout(request);await session.resolve(p.id);pending.current=null;cartRef.current=[];setCart([]);setTender("");setMessage(receipt.invoice+" saved · Change "+money(receipt.changeCentavos));
  try{await reload();}catch{setBlocked(true);setError("Sale saved. Reopen POS to refresh inventory.");}
 }catch(e){setError(pending.current?"Checkout not confirmed. Retry the same order. "+String(e):String(e));}finally{lock.current=false;setBusy(false);}}
 const price=(p:OperationalProduct)=>p.options.find(o=>o.id===(p.stockUnit==="gram"?"kilo":"piece"))?.priceCentavos??p.options[0]?.priceCentavos??0;
 const categories=["All",...Array.from(new Set(items.map(p=>p.category))).sort()];
 const filtered=items.filter(p=>(p.name+" "+p.sku+" "+p.category+" "+p.subcategory+" "+(p.batchNumber??"")+" "+(p.expiryDate??"")).toLowerCase().includes(search.trim().toLowerCase())&&(category==="All"||p.category===category)&&(tab!=="Inventory"||status==="All"||(status==="Out of stock"?p.stockQuantity===0:status==="Low stock"?p.stockQuantity>0&&p.stockQuantity<=p.lowStockQuantity:p.stockQuantity>p.lowStockQuantity))).sort((a,b)=>sort==="Z–A"?b.name.localeCompare(a.name):sort==="Price ↑"?price(a)-price(b):sort==="Price ↓"?price(b)-price(a):sort==="Stock ↑"?a.stockQuantity-b.stockQuantity:sort==="Stock ↓"?b.stockQuantity-a.stockQuantity:a.name.localeCompare(b.name));
 const choices=(values:string[])=>values.map(v=>({label:v,value:v}));
 const categoryFilter=<FilterDropdown label="Category" value={category} options={choices(categories)} onSelect={setCategory}/>;
 const sortFilter=<FilterDropdown label="Sort" value={sort} options={choices(["A–Z","Z–A","Price ↑","Price ↓","Stock ↑","Stock ↓"])} onSelect={setSort}/>;

 const frozen=initializing||busy||!!pending.current||blocked;
 async function cancelPending(){if(lock.current||!pending.current)return;lock.current=true;setBusy(true);try{await session.resolve(pending.current.id,true);pending.current=null;setError("");setMessage("Unconfirmed checkout cancelled.");}catch(e){setError(String(e));}finally{lock.current=false;setBusy(false);}}
 function navDisabled(t:OperationalTab){return frozen||(t!=="POS"&&cart.length>0);}
 function navigate(t:OperationalTab){if(!lock.current&&!navDisabled(t))setTab(t);}
 return <View style={{flex:1,backgroundColor:C.bg}}>
 <View style={{backgroundColor:C.white,borderBottomWidth:1,borderColor:C.border,paddingHorizontal:10,paddingVertical:6,flexDirection:"row",alignItems:"center",gap:8}}>
 <View style={{flex:1,minWidth:0,gap:2}}><Text numberOfLines={1} style={{color:C.muted,fontSize:11,fontWeight:"700"}}>{business.profile.name}</Text><Text numberOfLines={1} style={{color:C.text,fontWeight:"900",fontSize:wide?18:14}}>{OPERATIONAL_TITLES[tab]}</Text></View>
 <Button compact secondary label="Settings" disabled={frozen||cart.length>0} onPress={()=>setSettings(true)}/><Button compact secondary label="Appearance" disabled={frozen} onPress={()=>setAppearanceOpen(true)}/><Button compact secondary label={mode==="dark"?"Light Mode":"Dark Mode"} disabled={frozen} onPress={()=>{if(lock.current)return;lock.current=true;setBusy(true);const next={...currentAppearance,mode:mode==="dark"?"light" as const:"dark" as const};void saveAppearance(session.businessId,next).then(()=>setAppearance(next)).catch(e=>setError(String(e))).finally(()=>{lock.current=false;setBusy(false);});}}/>
 </View>
 <View style={{flex:1,flexDirection:wide?"row":"column",minHeight:0}}>
 {wide?<OperationalNavigation profile={business.profile} tab={tab} onChange={navigate} wide disabled={navDisabled}/>:null}
 <View style={{flex:1,minWidth:0,minHeight:0,padding:10,gap:8}}>
 {tab==="POS"?<View style={{flexDirection:"row",gap:6,alignItems:"center",flexWrap:"wrap"}}><View style={{flex:1,minWidth:0}}><Input value={search} onChangeText={setSearch} placeholder="Search name, SKU or category"/></View>{categoryFilter}{sortFilter}<Button compact label={list?"Grid":"List"} secondary disabled={frozen} onPress={()=>{if(lock.current)return;lock.current=true;setBusy(true);const next=!list;void savePosLayout(session.businessId,next?"compact-list":"product-grid").then(()=>setList(next)).catch(e=>setError(String(e))).finally(()=>{lock.current=false;setBusy(false);});}}/></View>:null}
 {error?<Text accessibilityRole="alert" style={{color:C.red}}>{error}</Text>:null}{message?<Text style={{color:C.success}}>{message}</Text>:null}
 {tab==="Dashboard"?<CanonicalDashboardScreen session={session} items={items} onNavigate={navigate}/>:tab==="Reports"||tab==="Activity"?<CanonicalReportsScreen key={tab} session={session} activity={tab==="Activity"}/>:<View style={{flex:1,flexDirection:"row",gap:8}}>
 {tab==="Inventory"?<TablePanel title="Inventory records" description="Manage products and stock movements." style={{flex:1,minHeight:0}} search={<Input value={search} onChangeText={setSearch} placeholder="Search products…"/>} filters={<>{categoryFilter}{sortFilter}<FilterDropdown label="Stock" value={status} options={choices(["All","Out of stock","Low stock","Healthy"])} onSelect={setStatus}/></>} actions={<View style={{flexDirection:"row",gap:6}}><Button compact secondary label="Import / Export" disabled={frozen} onPress={()=>setCsvOpen(true)}/><Button compact label="Add product" disabled={frozen} onPress={()=>setEdit("new")}/></View>}><DataTable fillHeight rows={filtered} minWidth={760} keyExtractor={p=>String(p.id)} columns={[
 {key:"sku",label:"SKU",width:110,render:p=><Text style={{color:C.text}}>{p.sku}</Text>},
 {key:"name",label:"PRODUCT",width:200,render:p=><Text style={{color:C.text,fontWeight:"800"}}>{p.name}</Text>},
 {key:"category",label:"CATEGORY",width:130,render:p=><Text style={{color:C.muted}}>{p.category}</Text>},
 {key:"stock",label:"STOCK",width:110,render:p=><Text style={{color:C.text}}>{presentCanonicalProduct(p).stockLabel}</Text>},
 {key:"price",label:"PRICE",width:110,render:p=><Text style={{color:C.text}}>{presentCanonicalProduct(p).priceLabel}</Text>},
 ...(business.profile.templateId==="agrivet"?[{key:"batch",label:"BATCH",width:110,render:(p:OperationalProduct)=><Text style={{color:C.muted}}>{p.batchNumber||"—"}</Text>},{key:"expiry",label:"EXPIRY",width:115,render:(p:OperationalProduct)=><Text style={{color:C.text}}>{p.expiryDate||"—"}</Text>}]:[]),
 {key:"actions",label:"ACTIONS",width:240,render:p=><View style={{flexDirection:"row",gap:6}}><Button compact secondary label="Edit" disabled={frozen} onPress={()=>setEdit(p)}/><Button compact secondary label="Stock" disabled={frozen} onPress={()=>setAdjust(p)}/></View>} ]}/></TablePanel>:<FlatList style={{flex:1}} key={String(columns)} numColumns={columns} data={filtered} keyExtractor={p=>String(p.id)} columnWrapperStyle={columns>1?{gap:8}:undefined} contentContainerStyle={{gap:8}} ListEmptyComponent={<Text style={{color:C.muted,padding:12}}>No products found.</Text>} renderItem={({item})=><View style={{flex:1,minWidth:0}}>{list?<CatalogListRow p={{...availablePresentation(item),selectable:!frozen&&availablePresentation(item).selectable}} onPress={()=>selectProduct(item)}/>:<CatalogCard p={{...availablePresentation(item),selectable:!frozen&&availablePresentation(item).selectable}} compact onPress={()=>selectProduct(item)}/>}</View>}/>}
 {tab==="POS"?<Panel style={{width:Math.min(320,Math.max(190,width*0.34)),padding:10,gap:8}}><View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:4}}><Text style={{color:C.text,fontWeight:"800"}}>Current order</Text><Button compact secondary label="Clear" disabled={frozen||!cart.length} onPress={()=>Alert.alert("Clear order?","Remove all items from this order?",[{text:"Keep",style:"cancel"},{text:"Clear",style:"destructive",onPress:()=>changeCart([])}])}/></View><ScrollView style={{flex:1}}>{cart.map((l,i)=><View key={i} style={{paddingVertical:6,borderBottomWidth:1,borderColor:C.border,gap:4}}><Text style={{color:C.text}}>{l.product.name} · {l.optionLabel}</Text><Text style={{color:C.muted}}>{l.quote.stockUnit==="gram"?l.quote.stockUnits/1000+" kg":l.quote.stockUnits+" pcs"} · {money(l.quote.lineTotalCentavos)}</Text><View style={{flexDirection:"row",alignItems:"center",gap:6,flexWrap:"wrap"}}>{l.mode==="quantity"&&l.quote.stockUnit==="piece"?<View style={{flexDirection:"row",alignItems:"center",gap:6}}><Button compact secondary label="−" disabled={frozen} onPress={()=>adjustLine(i,-1)}/><Text style={{color:C.text,fontWeight:"800",minWidth:24,textAlign:"center"}}>{l.quote.inputUnits}</Text><Button compact secondary label="+" disabled={frozen||remainingCanonicalStock(cart,l.product)<(l.product.options.find(o=>o.id===l.quote.optionId)?.stockPerOption??1)} onPress={()=>adjustLine(i,1)}/></View>:null}<Button compact secondary label="Remove" disabled={frozen} onPress={()=>removeLine(i)}/></View></View>)}</ScrollView><Text style={{color:C.green,fontSize:22,fontWeight:"900"}}>{pending.current&&!cart.length?"Recovered order":money(total)}</Text>{pending.current?<Text style={{color:C.text}}>Tender: {money(pending.current.tender)}</Text>:<View style={{gap:4}}><Input value={tender} onChangeText={setTender} keyboardType="decimal-pad" placeholder="Cash tendered (₱)"/><Button compact secondary label="Exact cash" disabled={frozen||total<=0} onPress={()=>setTender((total/100).toFixed(2))}/></View>}<Button compact label={busy?"Saving…":pending.current?"Retry checkout":"Checkout"} disabled={initializing||busy||blocked||(!cart.length&&!pending.current)} onPress={()=>void submit()}/>{pending.current?<Button compact secondary label="Cancel unconfirmed order" disabled={busy||blocked} onPress={()=>Alert.alert("Cancel checkout?","Only an order that has not been saved can be cancelled.",[{text:"Keep order",style:"cancel"},{text:"Cancel order",style:"destructive",onPress:()=>void cancelPending()}])}/>:null}</Panel>:null}
 </View>}
 </View></View>
 {!wide?<OperationalNavigation profile={business.profile} tab={tab} onChange={navigate} wide={false} disabled={navDisabled}/>:null}
 {csvOpen?<RetailCsvDialog weight={business.profile.templateId==="agrivet"} session={session} items={items} onClose={()=>setCsvOpen(false)} onSaved={async()=>{try{await reload();setMessage("Inventory import saved.");}catch{setBlocked(true);setError("Import saved. Reopen POS to refresh inventory.");}}}/>:null}
 {adjust?<StockAdjustmentDialog key={adjust.id} product={adjust} onClose={()=>setAdjust(null)} onSave={async(kind,delta,reference)=>{await session.inventory.adjust(session.businessId,adjust.id,kind,delta,reference);try{await reload();}catch{setBlocked(true);setError("Stock saved. Reopen POS to refresh inventory.");}}}/>:null}
 {selected?<SellingOptionDialog key={selected.id} product={selected} cart={cart} onAdd={changeCart} onClose={()=>setSelected(null)}/>:null}
 {edit?<RetailProductDialog templateId={business.profile.templateId} key={edit==="new"?"new":edit.id} product={edit==="new"?undefined:edit} onClose={()=>setEdit(null)} onSave={async draft=>{if(edit==="new")await session.inventory.create(session.businessId,draft);else await session.inventory.edit(session.businessId,edit.id,draft);try{await reload();}catch{setBlocked(true);setError("Product saved. Reopen POS to refresh inventory.");}}}/>:null}
 <SettingsModal visible={settings} profile={business.profile} canRestore={!frozen&&!cart.length&&!edit&&!adjust&&!selected} onClose={()=>setSettings(false)} onProfileSaved={refreshProfile} onRestored={restart}/>
 <AppearanceModal visible={appearance} onClose={()=>setAppearanceOpen(false)} onSave={async a=>{await saveAppearance(session.businessId,a);setAppearance(a);await refreshProfile();}}/>
 </View>;
}
