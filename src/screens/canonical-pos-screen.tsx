import {StocktakingDialog} from "../features/inventory/stocktaking-dialog";
import {HeldOrdersDialog} from "../features/pos/held-orders-dialog";
import type {HeldOrder} from "../db/held-orders";
import {RegisterDialog} from "../features/reports/register-dialog";
import {SupplierDialog} from "../features/inventory/supplier-dialog";
import {ReceiptActions,type AutoReceiptStatus} from "../features/receipts/receipt-actions";
import {saveReceiptPdf} from "../features/receipts/receipt-service";
import {BusinessPageHeading} from "../components/business-page-heading";
import {settlementTender,type CheckoutSettlement} from "../db/checkout-settlement";
import {KitchenDialog} from "../features/pos/kitchen-dialog";
import {SerialManager} from "../features/inventory/serial-manager";
import {ModifierEditor} from "../features/inventory/modifier-editor";
import {quotePreparedModifiers} from "../domain/preparation";
import {RecipeProductionDialog} from "../features/inventory/recipe-production-dialog";
import {BatchStockDialog} from "../features/inventory/batch-stock-dialog";
import {VariantFamilyDialog} from "../features/inventory/variant-family-dialog";
import {getOperationalTemplate} from "../templates/registry";
import {resolveBusinessCapabilities} from "../templates/business-features";
import {expiryAlertLabel} from "../features/inventory/expiry-status";
import {localDateKey} from "../features/pos/report-period";
import {useSalesMetrics} from "../features/pos/use-sales-metrics";
import {SalesComparisonIndicator,StockAlertIndicator,StockAlertsDialog,getOperationalStockAlerts} from "../components/operational-indicators";
import {HeaderAction} from "../components/header-action";
import {signalCompletedSale} from "../features/pos/checkout-feedback";
import {useQuickAccess} from "../features/pos/use-quick-access";
import {filterQuickAccess} from "../features/pos/quick-access";
import {CatalogQuickAccess,QuickAccessEmpty} from "../features/pos/catalog-quick-access";
import {PosProductSearch} from "../features/pos/pos-product-search";
import type {ProductSelectionResult} from "../features/pos/barcode-lookup";
import {useCartRemovalUndo} from "../features/pos/use-cart-removal-undo";
import {catalogColumnCount,operationalLayout,UI_TYPE} from "../theme/ui-metrics";
import {CurrentOrder} from "../features/pos/current-order";
import {quoteOperationalOption} from "../domain/agrivet-selling";
import {sumCentavos} from "../domain/selling";
import {RetailCsvDialog} from "../features/inventory/retail-csv-dialog";
import {OperationalNavigation,type OperationalTab} from "../components/operational-navigation";
import {CanonicalDashboardScreen} from "./canonical-dashboard-screen";
import {SettingsModal} from "../features/settings/settings-modal";
import {AppearanceModal} from "../features/appearance/appearance-modal";
import {saveAppearance,savePosLayout} from "../db/business-repository";
import type {BusinessDefinition} from "../business/types";
import {StockAdjustmentDialog} from "../features/inventory/stock-adjustment-dialog";
import {CanonicalReportsScreen} from "./canonical-reports-screen";
import {DataTable} from "../components/data-table";
import React,{useEffect,useMemo,useRef,useState} from "react";
import {Alert,FlatList,Text,View,useWindowDimensions} from "react-native";
import {Button,Input,TablePanel,FilterDropdown,ActionMenu,InlineNotice,EmptyState,LoadingNotice} from "../components/ui";
import {CatalogCard,CatalogListRow} from "../components/product-card";
import {useTheme} from "../context/theme";
import type {CanonicalSession} from "../db/canonical-session";
import type {OperationalProduct} from "../db/operational-catalog";
import {presentCanonicalProduct} from "../features/pos/catalog-presentation";
import {canonicalTotal,checkoutLines,directSellingOption,addCanonicalPieces,stepCanonicalLine,remainingCanonicalStock,createCartAvailability,type CanonicalCartLine} from "../features/pos/canonical-cart";
import {SellingOptionDialog} from "../features/pos/selling-option-dialog";
import {RetailProductDialog} from "../features/inventory/retail-product-dialog";
import {parseRequiredNumericInput} from "../utils/input-validation";
const money=(n:number)=>"₱"+(n/100).toFixed(2);
/** Staged Retail screen: host must supply isolated session and durable pending-request lifecycle before activation. */
export function CanonicalPosScreen({session,newRequestId,business,restart,refreshProfile}:{session:CanonicalSession;newRequestId:()=>Promise<string>;business:BusinessDefinition;restart:()=>void;refreshProfile:()=>Promise<void>}){
 const {colors:C,setAppearance,appearance:currentAppearance,mode}=useTheme(),{width,height}=useWindowDimensions();
 const [items,setItems]=useState<OperationalProduct[]>([]),[cart,setCart]=useState<CanonicalCartLine[]>([]),[selected,setSelected]=useState<OperationalProduct|null>(null),[edit,setEdit]=useState<OperationalProduct|"new"|null>(null),[search,setSearch]=useState(""),[list,setList]=useState(business.configuration.layoutId==="compact-list"),[tab,setTab]=useState<OperationalTab>("POS"),[tender,setTender]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[blocked,setBlocked]=useState(false);
 const [stocktakeOpen,setStocktakeOpen]=useState(false);
 const [held,setHeld]=useState<HeldOrder[]>([]),[heldOpen,setHeldOpen]=useState(false);
 const [lastReceipt,setLastReceipt]=useState<{id:number;status:AutoReceiptStatus}|null>(null);
 const [settlement,setSettlement]=useState<CheckoutSettlement|undefined>(undefined);
 const lock=useRef(false),pending=useRef<{id:string;tender:number;lines:ReturnType<typeof checkoutLines>;settlement?:CheckoutSettlement;heldOrderId?:number}|null>(null);
 const cartRef=useRef<CanonicalCartLine[]>([]),activeHeld=useRef<number|undefined>(undefined);
 const removal=useCartRemovalUndo<CanonicalCartLine>();
 const [initializing,setInitializing]=useState(true);
 const [salesRevision,setSalesRevision]=useState(0),[alertsOpen,setAlertsOpen]=useState(false);
 const metrics=useSalesMetrics(session,salesRevision);
 const capabilities=useMemo(()=>resolveBusinessCapabilities(business.profile.templateId,business.configuration.features),[business.profile.templateId,business.configuration.features]);
 const today=localDateKey(new Date());
 const stockAlerts=useMemo(()=>getOperationalStockAlerts(items,capabilities.batchExpiry,today),[items,capabilities.batchExpiry,today]);
 const [settings,setSettings]=useState(false),[appearance,setAppearanceOpen]=useState(false);
 const [csvOpen,setCsvOpen]=useState(false),[category,setCategory]=useState("All"),[sort,setSort]=useState("A–Z"),[status,setStatus]=useState("All");
 const [adjust,setAdjust]=useState<OperationalProduct|null>(null);
 const [batchOpen,setBatchOpen]=useState<OperationalProduct|null>(null);
 const [recipeOpen,setRecipeOpen]=useState<OperationalProduct|null>(null);
 const [kitchenOpen,setKitchenOpen]=useState(false);
 const [serialOpen,setSerialOpen]=useState<OperationalProduct|null>(null);
 const [modifierOpen,setModifierOpen]=useState<OperationalProduct|null>(null);
 const [orderDialogOpen,setOrderDialogOpen]=useState(false);
 const [variantOpen,setVariantOpen]=useState(false),[suppliersOpen,setSuppliersOpen]=useState(false),[registerOpen,setRegisterOpen]=useState(false);
 const cashierItems=useMemo(()=>items.filter(p=>!p.ingredientOnly),[items]);
 const quick=useQuickAccess(session.businessId,cashierItems,tab==="POS");
 const {wide,sideNav,navWidth,panelWidth,padding}=operationalLayout(width,height);
 const [catalogWidth,setCatalogWidth]=useState(0);
 const total=useMemo(()=>canonicalTotal(cart),[cart]),columns=list?1:catalogColumnCount(catalogWidth>0?catalogWidth:width-(sideNav?navWidth:0)-(wide?panelWidth+44:24));
 const tileWidth=catalogWidth>0?Math.max(1,Math.floor((catalogWidth-(columns-1)*8)/columns)):0;
 useEffect(()=>{removal.discard();},[session,items,tab,settings,removal.discard]);
 async function reload(){setItems(await session.catalog());}
 useEffect(()=>{let active=true;setInitializing(true);Promise.all([session.catalog(),session.pending(),session.heldOrders()]).then(([v,p,h])=>{if(active){setItems(v);setHeld(h);if(p)setTab("POS");pending.current=p?{id:p.requestId,tender:p.tenderCentavos,lines:[...p.lines],settlement:p.settlement,heldOrderId:p.heldOrderId}:null;if(p)setMessage("Unconfirmed checkout recovered. Retry to retrieve or complete the sale.");}}).catch(e=>{if(active){setBlocked(true);setError(String(e));}}).finally(()=>{if(active)setInitializing(false);});return()=>{active=false;};},[session]);
 function changeCart(next:CanonicalCartLine[],removedName?:string){
 if(lock.current||pending.current||blocked||initializing)return;
 const apply=()=>{if(removedName&&next.length)removal.remember(cartRef.current,next,removedName);else removal.discard();cartRef.current=next;setCart(next);setError("");setMessage("");};
 if(activeHeld.current===undefined){apply();return;}
 const id=activeHeld.current;lock.current=true;setBusy(true);
 void (async()=>{try{if(next.length)await session.hold(checkoutLines(next),canonicalTotal(next),id);else{await session.discardHeld(id);activeHeld.current=undefined;}apply();setHeld(await session.heldOrders());}catch(e){setError("Held order update failed. "+String(e));}finally{lock.current=false;setBusy(false);}})();
 }
 function selectProduct(product:OperationalProduct):ProductSelectionResult{
  if(product.ingredientOnly||frozen||lock.current||selected||orderDialogOpen||settings||appearance||edit||adjust||csvOpen||quick.manageOpen)return "rejected";
  try{
   if(remainingCanonicalStock(cartRef.current,product)<=0)throw Error("No remaining stock for "+product.name+".");
   const option=directSellingOption(product);
   if(option){changeCart(addCanonicalPieces(cartRef.current,product,option.id,1));return "added";}
   setSelected(product);return "options";
  }catch(e){setError(String(e));return "rejected";}
 }
 function adjustLine(index:number,delta:-1|1,expected:CanonicalCartLine){
  if(frozen||lock.current||cartRef.current[index]!==expected)return;
  try{const line=cartRef.current[index];if(!line)return;const product=items.find(p=>p.id===line.product.id);if(!product)throw Error("Product unavailable.");const before=cartRef.current,next=stepCanonicalLine(before,index,delta,product);changeCart(next,next.length===before.length-1?line.product.name:undefined);}catch(e){setError(String(e));}
 }
 function removeLine(index:number,expected:CanonicalCartLine){
  if(frozen||lock.current||cartRef.current[index]!==expected)return;
  changeCart(cartRef.current.filter((_,i)=>i!==index),expected.product.name);
 }
 function undoRemoved(){if(frozen||lock.current)return;const next=removal.take(cartRef.current);if(next)changeCart(next);}
 const remaining=useMemo(()=>createCartAvailability(cart,today),[cart,today]);
 function availablePresentation(product:OperationalProduct){return presentCanonicalProduct({...product,stockQuantity:Math.max(0,remaining(product))});}

 async function submit(){if(lock.current||blocked||initializing||(!cartRef.current.length&&!pending.current))return;removal.discard();lock.current=true;setBusy(true);setError("");try{
  if(!pending.current){const amount=parseRequiredNumericInput(tender,{scale:100,allowZero:true});settlementTender(canonicalTotal(cartRef.current),amount,settlement);pending.current={id:await newRequestId(),tender:amount,lines:checkoutLines(cartRef.current),settlement,heldOrderId:activeHeld.current};}
  const p=pending.current;const request={requestId:p.id,tenderCentavos:p.tender,lines:p.lines,settlement:p.settlement,heldOrderId:p.heldOrderId};await session.prepare(request);const receipt=await session.checkout(request);await session.resolve(p.id);pending.current=null;activeHeld.current=undefined;setSettlement(undefined);cartRef.current=[];setCart([]);setTender("");setMessage(receipt.invoice+" saved · Change "+money(receipt.changeCentavos));void signalCompletedSale(session.businessId);setSalesRevision(v=>v+1);
  setLastReceipt({id:receipt.id,status:"checking"});
  void saveReceiptPdf(session.businessId,{source:"universal",id:receipt.id},true).then(uri=>setLastReceipt(v=>v?.id===receipt.id?{id:receipt.id,status:uri?"saved":"manual"}:v)).catch(()=>setLastReceipt(v=>v?.id===receipt.id?{id:receipt.id,status:"failed"}:v));
  try{await reload();setHeld(await session.heldOrders());}catch{setBlocked(true);setError("Sale saved. Reopen POS to refresh inventory.");}
 }catch(e){setError(pending.current?"Checkout not confirmed. Retry the same order. "+String(e):String(e));}finally{lock.current=false;setBusy(false);}}
 const price=(p:OperationalProduct)=>p.options.find(o=>o.id===(p.stockUnit==="gram"?"kilo":"piece"))?.priceCentavos??p.options[0]?.priceCentavos??0;
 const itemsById=useMemo(()=>new Map(items.map(p=>[p.id,p])),[items]);
 const categories=useMemo(()=>["All",...Array.from(new Set(items.map(p=>p.category))).sort()],[items]);
 const searchIndex=useMemo(()=>new Map(items.map(p=>[p.id,(p.name+" "+p.sku+" "+(p.barcodes??[]).join(" ")+" "+p.category+" "+p.subcategory+" "+(p.batchNumber??"")+" "+(p.expiryDate??"")).toLowerCase()])),[items]);
 const query=search.trim().toLowerCase();
 const filtered=useMemo(()=>items.filter(p=>(tab!=="POS"||!p.ingredientOnly)&&(searchIndex.get(p.id)??"").includes(query)&&(category==="All"||p.category===category)&&(tab!=="Inventory"||status==="All"||(status==="Out of stock"?p.stockQuantity===0:status==="Low stock"?p.stockQuantity>0&&p.stockQuantity<=p.lowStockQuantity:p.stockQuantity>p.lowStockQuantity))).sort((a,b)=>sort==="Z–A"?b.name.localeCompare(a.name):sort==="Price ↑"?price(a)-price(b):sort==="Price ↓"?price(b)-price(a):sort==="Stock ↑"?a.stockQuantity-b.stockQuantity:sort==="Stock ↓"?b.stockQuantity-a.stockQuantity:a.name.localeCompare(b.name)),[items,tab,searchIndex,query,category,status,sort]);
 const visible=useMemo(()=>filterQuickAccess(filtered,quick.mode,quick.data),[filtered,quick.mode,quick.data]);
 const choices=(values:string[])=>values.map(v=>({label:v,value:v}));
 const frozen=initializing||busy||!!pending.current||blocked;
 const categoryFilter=<FilterDropdown label="Category" disabled={frozen} value={category} options={choices(categories)} onSelect={setCategory}/>;
 const sortFilter=<FilterDropdown label="Sort" disabled={frozen} value={sort} options={choices(["A–Z","Z–A","Price ↑","Price ↓","Stock ↑","Stock ↓"])} onSelect={setSort}/>;


 // Pending requests are authoritative; derive display totals only when their original quote can be verified.
 let pendingTotal:number|null=null;
 if(pending.current){try{pendingTotal=sumCentavos(pending.current.lines.map(l=>{const p=itemsById.get(l.productId),o=p?.options.find(o=>o.id===l.optionId);if(!p||!o||o.priceCentavos!==l.expectedPriceCentavos||(l.expectedStockPerOption!==undefined&&o.stockPerOption!==l.expectedStockPerOption)||(l.expectedQuantityScale!==undefined&&o.quantityScale!==l.expectedQuantityScale))throw Error("Unavailable pending quote");const base=quoteOperationalOption(o,l.inputUnits,l.mode,p.stockUnit==="gram").lineTotalCentavos;const mod=quotePreparedModifiers(p.modifiers??[],l.modifierSelections??[],p.id,l.inputUnits);if((p.modifiers?.length||l.expectedModifierConfiguration!==undefined)&&(mod.configuration!==l.expectedModifierConfiguration||mod.extraCentavos!==l.expectedModifierExtraCentavos))throw Error("Unavailable pending modifier quote");return sumCentavos([base,mod.extraCentavos]);}));}catch{pendingTotal=null;}}
 async function cancelPending(){if(lock.current||!pending.current)return;lock.current=true;setBusy(true);try{await session.resolve(pending.current.id,true);pending.current=null;activeHeld.current=undefined;setSettlement(undefined);cartRef.current=[];setCart([]);setTender("");removal.discard();setError("");setMessage("Unconfirmed checkout cancelled. Any held draft remains available.");setHeld(await session.heldOrders());}catch(e){setError(String(e));}finally{lock.current=false;setBusy(false);}}
 async function handleHeld(action:"hold"|"resume"|"discard",id?:number){if(lock.current||pending.current||blocked||initializing||settlement||orderDialogOpen||selected)return;if(action==="hold"?!cartRef.current.length:action==="resume"&&cartRef.current.length)return;lock.current=true;setBusy(true);setError("");try{if(action==="hold"){await session.hold(checkoutLines(cartRef.current),canonicalTotal(cartRef.current),activeHeld.current);activeHeld.current=undefined;cartRef.current=[];setCart([]);setTender("");removal.discard();setMessage("Order held.");}else if(action==="resume"&&id!==undefined){const restored=await session.resumeHeld(id);activeHeld.current=id;setItems(restored.items);cartRef.current=restored.cart;setCart(restored.cart);setTender("");removal.discard();setHeldOpen(false);setMessage("Order resumed.");}else if(action==="discard"&&id!==undefined){await session.discardHeld(id);setMessage("Held order discarded.");}setHeld(await session.heldOrders());}catch(e){setError(String(e));}finally{lock.current=false;setBusy(false);}}
 function navDisabled(t:OperationalTab){return frozen||stocktakeOpen||heldOpen||orderDialogOpen||!!selected||quick.manageOpen||alertsOpen||suppliersOpen||registerOpen||variantOpen||!!batchOpen||!!recipeOpen||!!modifierOpen||!!serialOpen||kitchenOpen||(t!=="POS"&&(cart.length>0||!!settlement));}
 function navigate(t:OperationalTab){if(!lock.current&&!navDisabled(t))setTab(t);}
 return <View style={{flex:1,backgroundColor:C.bg}}>
 <View style={{backgroundColor:C.white,borderBottomWidth:1,borderColor:C.border,paddingHorizontal:10,paddingVertical:6,flexDirection:"row",alignItems:"center",gap:8}}>
 <BusinessPageHeading profile={business.profile} compact={!wide} sampleNotice={session.businessId.startsWith("demo-")}/>
 {capabilities.kitchen?<Button compact secondary label="Kitchen" disabled={frozen||orderDialogOpen||!!selected} onPress={()=>setKitchenOpen(true)}/>:null}<SalesComparisonIndicator state={metrics.state} onRetry={metrics.refresh} compact={!wide}/><StockAlertIndicator count={stockAlerts.length} loading={initializing} compact={!wide} disabled={frozen||orderDialogOpen||!!selected} onPress={()=>setAlertsOpen(true)}/>
 <Button compact secondary label="Cash register" disabled={frozen||!!settlement||cart.length>0} onPress={()=>setRegisterOpen(true)}/><HeaderAction icon="settings" label="Settings" disabled={frozen||!!settlement||cart.length>0} onPress={()=>setSettings(true)}/><HeaderAction icon="appearance" label="Appearance" disabled={frozen} onPress={()=>setAppearanceOpen(true)}/><HeaderAction icon={mode==="dark"?"sun":"moon"} label={mode==="dark"?"Switch to light mode":"Switch to dark mode"} disabled={frozen} onPress={()=>{if(lock.current)return;lock.current=true;setBusy(true);const next={...currentAppearance,mode:mode==="dark"?"light" as const:"dark" as const};void saveAppearance(session.businessId,next).then(()=>setAppearance(next)).catch(e=>setError(String(e))).finally(()=>{lock.current=false;setBusy(false);});}}/>
 </View>
 <View style={{flex:1,flexDirection:sideNav?"row":"column",minHeight:0}}>
 {sideNav?<OperationalNavigation tab={tab} onChange={navigate} wide narrow={!wide} disabled={navDisabled}/>:null}
 <View style={{flex:1,minWidth:0,minHeight:0,padding,gap:6}}>
 {tab==="POS"?<View style={{flexDirection:"row",gap:6,alignItems:"center",flexWrap:"wrap"}}><View style={{flex:1,minWidth:wide?220:180}}><PosProductSearch barcodeEnabled={capabilities.barcode} products={cashierItems} value={search} onChange={setSearch} onSelect={selectProduct} disabled={frozen||!!selected||orderDialogOpen||settings||appearance||!!edit||!!adjust||csvOpen||quick.manageOpen}/></View><CatalogQuickAccess items={cashierItems} quick={quick} disabled={frozen||!!selected||orderDialogOpen||settings||appearance||!!edit||!!adjust||csvOpen}/>{categoryFilter}{sortFilter}<Button compact label={list?"Grid":"List"} secondary disabled={frozen} onPress={()=>{if(lock.current)return;lock.current=true;setBusy(true);const next=!list;void savePosLayout(session.businessId,next?"compact-list":"product-grid").then(()=>setList(next)).catch(e=>setError(String(e))).finally(()=>{lock.current=false;setBusy(false);});}}/></View>:null}
 {error?<InlineNotice tone="error" message={error}/>:message?<InlineNotice tone="success" message={message}/>:null}
 {tab==="POS"&&lastReceipt&&!cart.length&&!pending.current?<ReceiptActions key={lastReceipt.id} businessId={session.businessId} identity={{source:"universal",id:lastReceipt.id}} autoStatus={lastReceipt.status} disabled={busy}/>:null}
 {tab==="Dashboard"?<CanonicalDashboardScreen session={session} items={items} onNavigate={navigate} revision={salesRevision+metrics.attempt}/>:tab==="Reports"||tab==="Activity"?<CanonicalReportsScreen key={tab} receiptBusinessId={session.businessId} depositsEnabled={capabilities.deposits} serialsEnabled={capabilities.serials} session={session} activity={tab==="Activity"} catalogCount={items.length} onViewActivity={()=>navigate("Activity")} onExchange={value=>{setSettlement(value);setTender("");setTab("POS");setMessage("Exchange credit selected. Add replacement products to complete.");}} onRefundSaved={()=>{setSalesRevision(v=>v+1);void reload().catch(()=>{setBlocked(true);setError("Refund saved. Reopen POS to refresh inventory.");});}}/>:<View style={{flex:1,flexDirection:tab==="POS"&&!wide?"column":"row",gap:12,minHeight:0}}>
 {tab==="Inventory"?<TablePanel style={{flex:1,minHeight:0}} search={<Input inputKind="search" value={search} editable={!frozen} autoCorrect={false} onChangeText={setSearch} placeholder="Search products…"/>} filters={<>{categoryFilter}{sortFilter}<FilterDropdown label="Stock" disabled={frozen} value={status} options={choices(["All","Out of stock","Low stock","Healthy"])} onSelect={setStatus}/></>} actions={<View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}><Button compact secondary label="Stocktake" disabled={frozen} onPress={()=>setStocktakeOpen(true)}/><Button compact secondary label="Suppliers" disabled={frozen} onPress={()=>setSuppliersOpen(true)}/><Button compact secondary label="Import / Export" disabled={frozen} onPress={()=>setCsvOpen(true)}/>{capabilities.variants?<Button compact secondary label="Add variants" disabled={frozen} onPress={()=>setVariantOpen(true)}/>:null}<Button compact label="Add product" disabled={frozen} onPress={()=>setEdit("new")}/></View>}><DataTable fillHeight loading={initializing} emptyTitle={blocked?"Inventory unavailable":items.length?"No matching products":"No products yet"} emptyDescription={blocked?"Reopen POS to refresh your inventory.":items.length?"Try changing the search or filters.":"Use Add product or Import / Export to get started."} resetKey={JSON.stringify([search,category,sort,status])} rows={filtered} minWidth={760} keyExtractor={p=>String(p.id)} columns={[
 {key:"sku",label:"SKU",width:135,render:p=><Text style={{color:C.text,fontSize: UI_TYPE.body}}>{p.sku}</Text>},
 {key:"name",label:"PRODUCT",width:210,render:p=><View style={{gap:2}}><Text style={{color:C.text,fontSize: UI_TYPE.body,fontWeight:"800"}}>{p.name}</Text>{p.service?<Text style={{color:C.muted,fontSize: UI_TYPE.caption}}>Service</Text>:null}{p.madeToOrder?<Text style={{color:C.muted,fontSize: UI_TYPE.caption}}>Made to order</Text>:null}{p.ingredientOnly?<Text style={{color:C.muted,fontSize: UI_TYPE.caption}}>Ingredient only</Text>:null}{p.variantFamily?<Text style={{color:C.muted,fontSize: UI_TYPE.caption}}>Variant · {Object.entries(p.variantFamily.attributes).map(([k,v])=>k+": "+v).join(" / ")}</Text>:null}</View>},
 {key:"category",label:"CATEGORY",width:145,render:p=><Text style={{color:C.muted,fontSize: UI_TYPE.body}}>{p.category}</Text>},
 {key:"stock",label:"STOCK",width:110,render:p=><Text style={{fontSize:UI_TYPE.body,color:C.text}}>{p.service?"No stock required":p.madeToOrder?"Made to order":presentCanonicalProduct(p).stockLabel}</Text>},
 {key:"price",label:"PRICE",width:110,render:p=><Text style={{fontSize:UI_TYPE.body,color:C.text}}>{presentCanonicalProduct(p).priceLabel}</Text>},
 ...(capabilities.batchExpiry?[{key:"batch",label:"BATCH",width:110,render:(p:OperationalProduct)=><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{p.lots!==undefined?p.lots.filter(l=>l.quantity>0).length+" active batches":p.batchNumber||"—"}</Text>},{key:"expiry",label:"EXPIRY",width:115,render:(p:OperationalProduct)=><View><Text style={{fontSize:UI_TYPE.body,color:C.text}}>{p.lots!==undefined?"See batches":p.expiryDate||"—"}</Text>{p.lots===undefined&&expiryAlertLabel(p.expiryDate,today)?<Text style={{color:expiryAlertLabel(p.expiryDate,today)==="Expired"?C.red:C.warning,fontSize: UI_TYPE.caption}}>{expiryAlertLabel(p.expiryDate,today)}</Text>:null}</View>}]:[]),
 {key:"actions",label:"ACTIONS",width:152,render:p=><ActionMenu disabled={frozen} label="Manage" actions={[
 {label:"Edit product",onPress:()=>setEdit(p)},
 ...(!p.madeToOrder&&!p.service&&!p.serialTracking?[{label:p.lots!==undefined?"Manage batches":"Adjust stock",onPress:()=>p.lots!==undefined?setBatchOpen(p):setAdjust(p)}]:[]),
 ...(capabilities.batchExpiry&&!p.serialTracking&&!p.service&&!p.madeToOrder&&p.lots===undefined?[{label:"Enable batches",onPress:()=>setBatchOpen(p)}]:[]),
 ...(capabilities.recipeInventory&&!p.serialTracking&&!p.service&&!p.ingredientOnly&&p.stockUnit==="piece"?[{label:"Recipe and production",onPress:()=>setRecipeOpen(p)}]:[]),
 ...(capabilities.modifiers&&!p.serialTracking&&!p.service&&!p.ingredientOnly&&p.stockUnit==="piece"?[{label:"Modifiers",onPress:()=>setModifierOpen(p)}]:[]),
 ...(capabilities.serials&&!p.service&&!p.ingredientOnly&&!p.madeToOrder&&p.lots===undefined&&p.stockUnit==="piece"&&p.options.length===1&&p.options[0].id==="piece"?[{label:"Serial inventory",onPress:()=>setSerialOpen(p)}]:[])
 ]}/>} ]}/></TablePanel>:<FlatList onLayout={e=>setCatalogWidth(e.nativeEvent.layout.width)} style={{flex:1}} key={String(columns)} numColumns={columns} data={visible} keyExtractor={p=>String(p.id)} columnWrapperStyle={columns>1?{gap:8}:undefined} contentContainerStyle={{gap:8}} ListEmptyComponent={initializing?<LoadingNotice label="Loading catalog…"/>:blocked?<EmptyState title="Catalog unavailable" description="Reopen POS to refresh inventory."/>:!cashierItems.length?<EmptyState title="No sellable products yet" description="Add products in Inventory before starting a sale." actionLabel={frozen||cart.length||settlement?undefined:"Open inventory"} onAction={()=>navigate("Inventory")}/>:quick.mode==="all"?<EmptyState title="No matching products" description="Try another search or clear the category filter." actionLabel={frozen?undefined:"Clear filters"} onAction={()=>{setSearch("");setCategory("All");}}/>:<QuickAccessEmpty quick={quick}/>} renderItem={({item})=>{const p=availablePresentation(item),presentation={...p,selectable:!frozen&&p.selectable};return <View style={{minWidth:0,...(list?{flex:1}:tileWidth?{width:tileWidth,flexShrink:0}:{flex:1})}}>{list?<CatalogListRow sample={session.businessId.startsWith("demo-")} p={presentation} onPress={()=>selectProduct(item)}/>:<CatalogCard sample={session.businessId.startsWith("demo-")} p={presentation} compact={!wide} onPress={()=>selectProduct(item)}/>}</View>;}}/>}
 {tab==="POS"?<CurrentOrder heldCount={held.filter(h=>h.id!==activeHeld.current).length} onHold={()=>void handleHeld("hold")} onHeld={()=>{setError("");setHeldOpen(true);}} heldDisabled={!!selected||orderDialogOpen} depositsEnabled={capabilities.deposits} cart={cart} compact={!wide} panelWidth={panelWidth} frozen={frozen} busy={busy} blocked={blocked} initializing={initializing} pendingTender={pending.current?.tender??null} pendingTotal={pendingTotal} settlement={pending.current?.settlement??settlement} onSettlement={v=>{if(!lock.current&&!pending.current)setSettlement(v);}} tender={tender} onTender={v=>{if(!lock.current&&!pending.current)setTender(v);}} onStep={adjustLine} onRemove={removeLine} undoName={removal.label} onUndo={undoRemoved} onPaymentOpen={removal.discard} onDialogChange={setOrderDialogOpen} onClear={()=>{changeCart([]);setSettlement(undefined);}} onSubmit={()=>void submit()} onCancelPending={()=>Alert.alert("Cancel checkout?","Only an order that has not been saved can be cancelled.",[{text:"Keep order",style:"cancel"},{text:"Cancel order",style:"destructive",onPress:()=>void cancelPending()}])} error={error}/>:null}
 </View>}
 </View></View>
 {!sideNav?<OperationalNavigation tab={tab} onChange={navigate} wide={false} disabled={navDisabled}/>:null}
 {alertsOpen?<StockAlertsDialog alerts={stockAlerts} expiry={capabilities.batchExpiry} today={today} onClose={()=>setAlertsOpen(false)} onInventory={cart.length||frozen?undefined:()=>{setAlertsOpen(false);setTab("Inventory");}}/>:null}
 {csvOpen?<RetailCsvDialog weight={capabilities.stockUnits.includes("gram")&&!capabilities.stockUnits.includes("piece")} metadata={capabilities.batchExpiry} session={session} items={items} onClose={()=>setCsvOpen(false)} onSaved={async()=>{try{await reload();setMessage("Inventory import saved.");}catch{setBlocked(true);setError("Import saved. Reopen POS to refresh inventory.");}}}/>:null}
 {kitchenOpen?<KitchenDialog session={session} onClose={()=>setKitchenOpen(false)}/>:null}
 {serialOpen?<SerialManager key={serialOpen.id} session={session} product={serialOpen} onClose={()=>setSerialOpen(null)} onSaved={async()=>{try{await reload();setMessage("Serial inventory saved.");}catch{setBlocked(true);setError("Serial inventory saved. Reopen POS to refresh.");}}}/>:null}
 {modifierOpen?<ModifierEditor key={modifierOpen.id} product={modifierOpen} items={items} onClose={()=>setModifierOpen(null)} onSave={async groups=>{await session.inventory.saveModifiers(session.businessId,modifierOpen.id,groups);try{await reload();setMessage("Modifiers saved.");}catch{setBlocked(true);setError("Modifiers saved. Reopen POS to refresh inventory.");}}}/>:null}
 {recipeOpen?<RecipeProductionDialog key={recipeOpen.id} product={recipeOpen} items={items} session={session} onClose={()=>setRecipeOpen(null)} onProduced={async()=>{try{await reload();setMessage("Preparation saved.");}catch{setBlocked(true);setError("Preparation saved. Reopen POS to refresh inventory.");}}}/>:null}
 {stocktakeOpen?<StocktakingDialog session={session} onClose={()=>setStocktakeOpen(false)} onSaved={async changed=>{setStocktakeOpen(false);try{await reload();setError("");setMessage(changed+" stock count difference(s) reconciled.");}catch{setBlocked(true);setError("Stocktake saved. Reopen POS to refresh inventory.");}}}/>:null}
 {heldOpen?<HeldOrdersDialog rows={held.filter(h=>h.id!==activeHeld.current)} busy={busy} canResume={!cart.length&&!settlement} error={error} onClose={()=>{if(!lock.current)setHeldOpen(false);}} onResume={id=>void handleHeld("resume",id)} onDiscard={id=>void handleHeld("discard",id)}/>:null}
 {registerOpen?<RegisterDialog sample={session.businessId.startsWith("demo-")} session={session} onClose={()=>setRegisterOpen(false)}/>:null}
 {suppliersOpen?<SupplierDialog session={session} onClose={()=>setSuppliersOpen(false)}/>:null}
 {batchOpen?<BatchStockDialog loadSuppliers={session.suppliers} key={batchOpen.id} product={batchOpen} onClose={()=>setBatchOpen(null)} onSave={async a=>{const id=batchOpen.id;if(a.kind==="enable")await session.inventory.enableBatches(session.businessId,id);else if(a.kind==="receive")await session.inventory.receiveBatch(session.businessId,id,a.quantity,a.batchNumber,a.expiryDate,a.reference,a.purchase);else await session.inventory.deductBatch(session.businessId,id,a.lotId,a.quantity,a.kind==="damage"?"damage":"adjustment",a.reference);try{await reload();setMessage("Batch inventory saved.");}catch{setBlocked(true);setError("Batch saved. Reopen POS to refresh inventory.");}}}/>:null}
 {adjust?<StockAdjustmentDialog loadSuppliers={session.suppliers} key={adjust.id} product={adjust} onClose={()=>setAdjust(null)} onSave={async(kind,delta,reference,purchase)=>{await session.inventory.adjust(session.businessId,adjust.id,kind,delta,reference,purchase);try{await reload();setError("");setMessage("Stock movement saved.");}catch{setBlocked(true);setError("Stock saved. Reopen POS to refresh inventory.");}}}/>:null}
 {selected?<SellingOptionDialog key={selected.id} product={selected} cart={cart} onAdd={changeCart} onClose={()=>setSelected(null)}/>:null}
 {variantOpen?<VariantFamilyDialog defaultCategory={getOperationalTemplate(business.profile.templateId).defaultCategories[0]??""} onClose={()=>setVariantOpen(false)} onSave={async(parent,axes,inputs)=>{await session.inventory.createVariantFamily(session.businessId,parent,axes,inputs);try{await reload();setMessage("Product variants saved.");}catch{setBlocked(true);setError("Variants saved. Reopen POS to refresh inventory.");}}}/>:null}
 {edit?<RetailProductDialog features={business.configuration.features} templateId={business.profile.templateId} key={edit==="new"?"new":edit.id} product={edit==="new"?undefined:edit} onClose={()=>setEdit(null)} onSave={async draft=>{if(edit==="new")await session.inventory.create(session.businessId,draft);else await session.inventory.edit(session.businessId,edit.id,draft);try{await reload();setError("");setMessage("Product saved.");}catch{setBlocked(true);setError("Product saved. Reopen POS to refresh inventory.");}}}/>:null}
 <SettingsModal visible={settings} profile={business.profile} features={business.configuration.features} canCustomize canRestore={!frozen&&!settlement&&!cart.length&&!edit&&!adjust&&!selected&&!suppliersOpen&&!variantOpen&&!batchOpen&&!recipeOpen&&!modifierOpen&&!serialOpen} onClose={()=>setSettings(false)} onProfileSaved={refreshProfile} onRestored={restart}/>
 <AppearanceModal visible={appearance} onClose={()=>setAppearanceOpen(false)} onSave={async a=>{await saveAppearance(session.businessId,a);setAppearance(a);await refreshProfile();}}/>
 </View>;
}
