import {UI_TYPE} from "../theme/ui-metrics";
import {formatActivityKind} from "../features/pos/activity-presentation";
import {RegisterDialog} from "../features/reports/register-dialog";
import {ProfitDialog} from "../features/reports/profit-dialog";
import {ReceiptActions} from "../features/receipts/receipt-actions";
import type {CheckoutSettlement} from "../db/checkout-settlement";
import {DepositDialog} from "../features/pos/deposit-dialog";
import {SerialManager} from "../features/inventory/serial-manager";
import {RefundDialog} from "../features/pos/refund-dialog";
import type {CanonicalSession} from "../db/canonical-session";
import {CategorySalesPanel} from "../components/category-sales-panel";
import {DialogBackdrop} from "@/components/ui";
import {localDateKey,validPeriod,formatPhilippineDateTime} from "../features/pos/report-period";
import {shareCsv} from "../features/inventory/retail-inventory-csv";
import {HistoryPager} from "../components/history-pager";
import {DEFAULT_TABLE_PAGE_SIZE,type TablePageSize} from "../components/table-pagination";
import type {HistoryRepository} from "../db/history-repository";
import type {HistorySummary,HistoryPage,ActivityRow,HistoryFilter} from "../db/history-query";
import React,{useEffect,useState,useRef} from "react";
import {Modal,ScrollView,Text,View} from "react-native";
import {Button,Input,TablePanel,FilterDropdown,ActionMenu,InlineNotice} from "../components/ui";
import {DataTable} from "../components/data-table";
import {useTheme} from "../context/theme";
import type {ReportSale,ReportLine} from "../db/canonical-reports";
const money=(v:number)=>"₱"+(v/100).toFixed(2);
export function CanonicalReportsScreen({session,receiptBusinessId,activity=false,header,catalogCount,onViewActivity,onRefundSaved,onExchange,depositsEnabled=true,serialsEnabled=true}:{session:HistoryRepository&Partial<Pick<CanonicalSession,"refundLines"|"refund"|"refundSummary"|"serialRecords"|"depositBalances"|"issueDeposit"|"returnDeposit"|"profit"|"expenses"|"addExpense"|"voidExpense"|"register"|"openRegister"|"moveCash"|"closeRegister"|"registerReport">>;receiptBusinessId?:string;activity?:boolean;depositsEnabled?:boolean;serialsEnabled?:boolean;header?:React.ReactNode;catalogCount?:number;onViewActivity?:()=>void;onRefundSaved?:()=>void;onExchange?:(settlement:CheckoutSettlement)=>void}){
 const {colors:C}=useTheme();
 const [error,setError]=useState(""),[search,setSearch]=useState(""),[attempt,setAttempt]=useState(0);
 const [from,setFrom]=useState(""),[to,setTo]=useState(""),[kind,setKind]=useState("All"),[exporting,setExporting]=useState(false);
 const [size,setSize]=useState<TablePageSize>(DEFAULT_TABLE_PAGE_SIZE);
 const [selection,setSelection]=useState({key:"",page:0});
 const [result,setResult]=useState<{key:string;page:HistoryPage<ReportSale>|HistoryPage<ActivityRow>}|null>(null);
 const [kinds,setKinds]=useState<{kind:string;count:number}[]>([]),[kindError,setKindError]=useState("");
 const [failedKey,setFailedKey]=useState("");
 const [selected,setSelected]=useState<ReportSale|null>(null),[details,setDetails]=useState<ReportLine[]|null>(null),[detailError,setDetailError]=useState("");
 const [profitOpen,setProfitOpen]=useState(false),[registerOpen,setRegisterOpen]=useState(false);
 const [depositsOpen,setDepositsOpen]=useState(false),[serialLookup,setSerialLookup]=useState(false);
 const [refundSale,setRefundSale]=useState<ReportSale|null>(null),[refundNotice,setRefundNotice]=useState(""),[refundReport,setRefundReport]=useState(false),[refundData,setRefundData]=useState<Awaited<ReturnType<CanonicalSession["refundSummary"]>>|null>(null),[refundError,setRefundError]=useState("");
 const [activityDetail,setActivityDetail]=useState<ActivityRow|null>(null);
 const exportLock=useRef(false);
 const [overview,setOverview]=useState(false),[summary,setSummary]=useState<HistorySummary|null>(null),[summaryError,setSummaryError]=useState("");
 useEffect(()=>{if(!overview||activity)return;let active=true;setSummary(null);setSummaryError("");session.dashboard().then(v=>{if(active)setSummary(v);}).catch(e=>{if(active)setSummaryError(String(e));});return()=>{active=false;};},[session,overview,activity,attempt]);
 const valid=validPeriod(from,to),filter:HistoryFilter={search,from,to,kind};
 const filterKey=JSON.stringify([from,to,kind,search,activity,size]),requested=selection.key===filterKey?selection.page:0;
 const requestKey=JSON.stringify([filterKey,requested,attempt]);
 const current=result?.key===requestKey?result.page:null;
 const loading=valid&&!current&&failedKey!==requestKey;
 useEffect(()=>{if(!refundReport||!session.refundSummary||!valid)return;let active=true;setRefundData(null);setRefundError("");session.refundSummary(from,to).then(v=>{if(active)setRefundData(v);}).catch(e=>{if(active)setRefundError(String(e));});return()=>{active=false;};},[refundReport,session,from,to,valid,attempt]);
 useEffect(()=>{let active=true;setKinds([]);setKindError("");if(activity)session.activityKinds().then(v=>{if(active)setKinds(v);}).catch(e=>{if(active)setKindError(String(e));});return()=>{active=false;};},[session,activity,attempt]);
 useEffect(()=>{
  let active=true;setResult(null);setError("");setFailedKey("");
  if(!valid)return;
  const timer=setTimeout(()=>{
   const request=activity?session.activityPage({search,from,to,kind},requested,size):session.salesPage({search,from,to,kind},requested,size);
   request.then(page=>{if(active)setResult({key:requestKey,page});}).catch(e=>{if(active){setFailedKey(requestKey);setError(String(e));}});
  },search?180:0);
  return()=>{active=false;clearTimeout(timer);};
 },[session,activity,search,from,to,kind,valid,requested,size,requestKey]);
 useEffect(()=>{let active=true;setDetails(null);setDetailError("");if(selected)session.saleDetails(selected.source,selected.id).then(v=>{if(active)setDetails(v);}).catch(e=>{if(active)setDetailError(String(e));});return()=>{active=false;};},[selected,session]);
 const text=(v:string,color=C.text)=><Text style={{fontSize: UI_TYPE.body,color}}>{v}</Text>;
 const preview=(v:string)=><Text numberOfLines={2} style={{fontSize: UI_TYPE.body,color:C.text}}>{v||"—"}</Text>;
 const sales=(!activity?current?.rows??[]:[]) as ReportSale[];
 const movements=(activity?current?.rows??[]:[]) as ActivityRow[];
 const count=current?.count??0;
 const resetKey=requestKey;
 function preset(value:"all"|"today"|"month"){const now=new Date(),today=localDateKey(now);setFrom(value==="all"?"":value==="today"?today:localDateKey(new Date(now.getFullYear(),now.getMonth(),1)));setTo(value==="all"?"":today);}
 async function exportRows(){if(exportLock.current||!valid||!current)return;exportLock.current=true;setExporting(true);setError("");try{
 if(activity){const {rows}=await session.exportActivity(filter);await shareCsv("unipos-activity.csv",[["date_time_ph","product","action","change","recorded_balance_or_value","reference","details","old_value","original_details"],...rows.map(m=>[formatPhilippineDateTime(m.created_at),m.name,m.kind,m.change,m.balance,m.reference,m.details,m.old_value,m.raw_details])]);}
 else {const {rows}=await session.exportSales(filter);await shareCsv("unipos-sales.csv",[["invoice","date_time_ph","total_php","tender_php","change_php","items_summary"],...rows.map(s=>[s.invoice_no,formatPhilippineDateTime(s.created_at),(s.total_centavos/100).toFixed(2),(s.tender_centavos/100).toFixed(2),(s.change_centavos/100).toFixed(2),s.items_summary??""])]);}
 }catch(e){setError(String(e));}finally{exportLock.current=false;setExporting(false);}}

 return <View style={{flex:1,minHeight:0,gap:8}}>

 {header}
 {activity&&kinds.length?<View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{text("All activity · "+kinds.reduce((sum,k)=>sum+k.count,0).toLocaleString(),C.muted)}{text("Sales · "+kinds.filter(k=>k.kind.toLowerCase()==="sale").reduce((sum,k)=>sum+k.count,0).toLocaleString(),C.muted)}{text("Stock updates · "+kinds.filter(k=>["stock_update","stock_adjust","restock","adjustment","damage","opening"].includes(k.kind.toLowerCase())).reduce((sum,k)=>sum+k.count,0).toLocaleString(),C.muted)}{text("Catalog changes · "+kinds.filter(k=>["product_create","product_edit","price_update","product_archive","product_add","product_update"].includes(k.kind.toLowerCase())).reduce((sum,k)=>sum+k.count,0).toLocaleString(),C.muted)}</View>:null}
 <TablePanel style={{flex:1,minHeight:0}} search={<Input value={search} onChangeText={setSearch} placeholder="Search records…"/>} actions={<View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>{!activity?<ActionMenu label="More reports" actions={[
 ...(depositsEnabled&&session.depositBalances&&session.issueDeposit&&session.returnDeposit?[{label:"Container deposits",onPress:()=>setDepositsOpen(true)}]:[]),
 ...(serialsEnabled&&session.serialRecords?[{label:"Serials and warranties",onPress:()=>setSerialLookup(true)}]:[]),
 ...(session.refundSummary&&valid?[{label:"Refund history",onPress:()=>setRefundReport(true)}]:[]),
 {label:"Sales overview",onPress:()=>setOverview(true)},
 ...(onViewActivity?[{label:"Activity history",onPress:onViewActivity}]:[])
 ]}/>:null}{!activity&&session.profit&&session.expenses&&session.addExpense&&session.voidExpense?<Button compact secondary label="Profit & expenses" onPress={()=>setProfitOpen(true)}/>:null}{!activity&&session.register&&session.openRegister&&session.moveCash&&session.closeRegister&&session.registerReport?<Button compact secondary label="Cash register" onPress={()=>setRegisterOpen(true)}/>:null}<Button compact secondary label={exporting?"Exporting…":"Export CSV"} busy={exporting} disabled={!valid||!current||!count||exporting} onPress={()=>void exportRows()}/></View>}>
 <View style={{flexDirection:"row",flexWrap:"wrap",alignItems:"center",gap:6}}><Button compact secondary label="All dates" onPress={()=>preset("all")}/><Button compact secondary label="Today" onPress={()=>preset("today")}/><Button compact secondary label="This month" onPress={()=>preset("month")}/><View style={{flex:1,minWidth:125}}><Input value={from} onChangeText={setFrom} placeholder="From YYYY-MM-DD"/></View><View style={{flex:1,minWidth:125}}><Input value={to} onChangeText={setTo} placeholder="To YYYY-MM-DD"/></View>{activity?<FilterDropdown label="Action" value={kind} options={["All",...kinds.map(k=>k.kind)].map(v=>({label:formatActivityKind(v),value:v}))} onSelect={setKind}/>:null}</View>
 {refundNotice?<InlineNotice tone="success" message={refundNotice}/>:null}{!valid?<InlineNotice tone="warning" message="Enter valid dates in chronological order."/>:null}{error?<InlineNotice tone="error" message={error}/>:null}{kindError?<InlineNotice tone="error" message={kindError}/>:null}
 {loading?null:current?text(count.toLocaleString()+" records"+(activity?"":" · Gross sales "+money(current.totalCentavos))+(count?" · Tap a row for details":""),C.muted):null}
 {failedKey===requestKey||kindError?<Button compact secondary label="Retry" onPress={()=>setAttempt(v=>v+1)}/>:null}
 {activity?<DataTable fillHeight paginate={false} loading={loading} emptyTitle={!valid?"Invalid date range":failedKey===requestKey?"Records unavailable":"No matching records"} emptyDescription={!valid?"Correct the dates to continue.":failedKey===requestKey?"Use Retry to reload.":"Try changing the search or date range."} resetKey={resetKey} rows={movements} minWidth={760} keyExtractor={m=>m.key} onRowPress={setActivityDetail} rowAccessibilityLabel={m=>"View activity for "+m.name+", "+formatActivityKind(m.kind)+", "+formatPhilippineDateTime(m.created_at)+", "+m.change+", balance "+m.balance} columns={[
 {key:"time",label:"DATE / TIME",width:225,render:m=>text(formatPhilippineDateTime(m.created_at),C.muted)},
 {key:"name",label:"PRODUCT",width:180,render:m=>text(m.name)},
 {key:"kind",label:"ACTIVITY",width:190,render:m=>text(formatActivityKind(m.kind))},
 {key:"delta",label:"CHANGE",width:140,render:m=>preview(m.change)},
 {key:"balance",label:"BALANCE / VALUE",width:160,render:m=>preview(m.balance)},
 {key:"ref",label:"REFERENCE",width:160,render:m=>text(m.reference)}]}/>:<DataTable fillHeight paginate={false} loading={loading} emptyTitle={!valid?"Invalid date range":failedKey===requestKey?"Records unavailable":"No matching records"} emptyDescription={!valid?"Correct the dates to continue.":failedKey===requestKey?"Use Retry to reload.":"Try changing the search or date range."} resetKey={resetKey} rows={sales} minWidth={660} keyExtractor={s=>s.source+":"+s.id} onRowPress={setSelected} rowAccessibilityLabel={s=>"View receipt "+s.invoice_no+", "+formatPhilippineDateTime(s.created_at)+", "+money(s.total_centavos)+", "+(s.items_summary??"")} columns={[
 {key:"invoice",label:"INVOICE",width:155,render:s=>text(s.invoice_no)},
 {key:"date",label:"DATE / TIME",width:225,render:s=>text(formatPhilippineDateTime(s.created_at),C.muted)},
 {key:"items",label:"ITEMS",width:220,render:s=>text(s.items_summary??"")},
 {key:"total",label:"TOTAL",width:132,render:s=>text(money(s.total_centavos))},
 {key:"tender",label:"TENDER",width:120,render:s=>text(money(s.tender_centavos))},
 {key:"change",label:"CHANGE",width:120,render:s=>text(money(s.change_centavos))} ]}/>}
 <HistoryPager count={count} page={current?.page??requested} size={size} busy={loading||!valid||!current} onPage={page=>setSelection({key:filterKey,page})} onSize={next=>{setSize(next);setSelection({key:"",page:0});}}/>
 </TablePanel>
 {registerOpen&&session.register&&session.openRegister&&session.moveCash&&session.closeRegister&&session.registerReport?<RegisterDialog sample={receiptBusinessId?.startsWith("demo-")} session={{register:session.register,openRegister:session.openRegister,moveCash:session.moveCash,closeRegister:session.closeRegister,registerReport:session.registerReport}} onClose={()=>setRegisterOpen(false)}/>:null}
 {profitOpen&&session.profit&&session.expenses&&session.addExpense&&session.voidExpense?<ProfitDialog session={{profit:session.profit,expenses:session.expenses,addExpense:session.addExpense,voidExpense:session.voidExpense}} initialFrom={from} initialTo={to} onClose={()=>setProfitOpen(false)}/>:null}
 {overview&&!activity?<Modal visible transparent animationType="fade" onRequestClose={()=>setOverview(false)}><View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0009"}}><DialogBackdrop onClose={()=>setOverview(false)}/><ScrollView style={{width:"100%",maxWidth:650,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal}} contentContainerStyle={{padding:14,gap:12}}><Text style={{fontSize: UI_TYPE.heading,fontWeight:"900",color:C.text}}>Sales overview</Text>{summary?<>{text("Average gross order today: "+money(summary.todayCount?Math.round(summary.todayCentavos/summary.todayCount):0))}{text("Monthly gross sales: "+money(summary.monthCentavos))}{summary.refunds?text("Monthly refunds: "+money(summary.refunds.monthRefundCentavos)):null}{summary.refunds?text("Monthly net sales: "+money(summary.monthCentavos-summary.refunds.monthRefundCentavos)):null}{catalogCount!==undefined?text("Catalog items: "+catalogCount):null}<CategorySalesPanel categorySales={summary.categorySales} money={money}/></>:text(summaryError||"Preparing overview…",summaryError?C.red:C.muted)}{summaryError?<Button compact secondary label="Retry" onPress={()=>setAttempt(v=>v+1)}/>:null}<Button secondary label="Close" onPress={()=>setOverview(false)}/></ScrollView></View></Modal>:null}
 {activityDetail?<Modal visible transparent animationType="fade" onRequestClose={()=>setActivityDetail(null)}><View style={{flex:1,justifyContent:"center",padding:12,backgroundColor:"#0009"}}><DialogBackdrop onClose={()=>setActivityDetail(null)}/><View style={{width:"100%",maxWidth:860,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal,padding:20,gap:14}}>
 <View style={{gap:6}}><Text accessibilityRole="header" style={{fontSize:UI_TYPE.heading,fontWeight:"900",color:C.text}}>{formatActivityKind(activityDetail.kind)}</Text><Text style={{fontSize:UI_TYPE.emphasis,fontWeight:"800",color:C.text}}>{activityDetail.name}</Text></View>
 <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:12,paddingBottom:4}}>
 <View style={{gap:6,paddingVertical:4}}><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{formatPhilippineDateTime(activityDetail.created_at)}</Text><Text selectable style={{fontSize:UI_TYPE.body,color:C.text}}>Reference: {activityDetail.reference||"—"}</Text></View>
 {[{label:"Previous Value",value:activityDetail.old_value},{label:"New Value / Balance",value:activityDetail.balance},{label:"Change",value:activityDetail.change},{label:"Details",value:activityDetail.raw_details||activityDetail.details}].filter(v=>v.value).map(v=><View key={v.label} style={{gap:8,padding:16,borderWidth:1,borderColor:C.border,borderRadius:C.radiusControl,backgroundColor:C.surfaceAlt}}><Text style={{color:C.muted,fontSize:UI_TYPE.body,fontWeight:"700"}}>{v.label}</Text><Text selectable style={{fontSize:UI_TYPE.emphasis,lineHeight:26,color:C.text}}>{v.value}</Text></View>)}
 </ScrollView><Button secondary label="Close" onPress={()=>setActivityDetail(null)}/></View></View></Modal>:null}
 {depositsOpen&&session.depositBalances&&session.issueDeposit&&session.returnDeposit?<DepositDialog session={{depositBalances:session.depositBalances,issueDeposit:session.issueDeposit,returnDeposit:session.returnDeposit}} onClose={()=>setDepositsOpen(false)}/>:null}
 {serialLookup&&session.serialRecords?<SerialManager session={session as CanonicalSession} onClose={()=>setSerialLookup(false)} onSaved={async()=>{onRefundSaved?.();}}/>:null}
 {refundReport?<Modal visible transparent animationType="fade" onRequestClose={()=>setRefundReport(false)}><View style={{flex:1,justifyContent:"center",backgroundColor:"#0009",padding:12}}><DialogBackdrop onClose={()=>setRefundReport(false)}/><ScrollView style={{width:"100%",maxWidth:650,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal}} contentContainerStyle={{padding:14,gap:8}}><Text style={{color:C.text,fontSize: UI_TYPE.heading,fontWeight:"900"}}>Refund history</Text>{text("By refund date · "+(from||"All dates")+" to "+(to||"present"),C.muted)}{refundData?<>{text("Refund total: "+money(refundData.totalCentavos))}{text("Gross sales (all receipts in date range): "+money(refundData.grossCentavos))}{text("Net sales: "+money(refundData.netCentavos))}{text("Receipt search does not filter these period totals.",C.muted)}{refundData.rows.map(v=><View key={v.id} style={{gap:4,paddingVertical:8,borderBottomWidth:1,borderColor:C.border}}>{text("RF-"+v.id+" · "+v.invoice_no+" · "+money(v.total_centavos))}{text(formatPhilippineDateTime(v.created_at)+" · "+v.reason,C.muted)}</View>)}</>:text(refundError||"Loading refunds…",refundError?C.red:C.muted)}<Button compact secondary label="Close" onPress={()=>setRefundReport(false)}/></ScrollView></View></Modal>:null}
 {refundSale&&session.refundLines&&session.refund?<RefundDialog saleId={refundSale.id} invoice={refundSale.invoice_no} load={session.refundLines} save={session.refund} onClose={()=>setRefundSale(null)} onExchange={onExchange?settlement=>{setRefundSale(null);onExchange(settlement);}:undefined} onSaved={receipt=>{setRefundSale(null);setRefundNotice(receipt.reference+" recorded · "+money(receipt.totalCentavos));setAttempt(v=>v+1);onRefundSaved?.();}}/>:null}
 {selected?<Modal visible transparent animationType="fade" onRequestClose={()=>setSelected(null)}><View style={{flex:1,justifyContent:"center",backgroundColor:"#0009",padding:12}}><DialogBackdrop onClose={()=>setSelected(null)}/><ScrollView style={{width:"100%",maxWidth:650,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal}} contentContainerStyle={{padding:14,gap:8}}><Text style={{fontSize: UI_TYPE.emphasis,fontWeight:"900",color:C.text}}>{selected.invoice_no}</Text>{text(formatPhilippineDateTime(selected.created_at),C.muted)}
 {detailError?text(detailError,C.red):!details?text("Preparing transaction…",C.muted):details.map(l=><View key={l.lineNo} style={{gap:4,borderBottomWidth:1,borderColor:C.border,paddingVertical:8}}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{l.productName} · {l.optionLabel}</Text>{text((l.category??"Unclassified (historical)")+" · "+l.stockLabel,C.muted)}{text("Recorded option price "+money(l.priceCentavos)+" · Line total "+money(l.totalCentavos))}</View>)}
 {text("Total "+money(selected.total_centavos))}{text("Tender "+money(selected.tender_centavos))}{text("Change "+money(selected.change_centavos))}{receiptBusinessId&&details&&!detailError?<ReceiptActions key={selected.source+":"+selected.id} businessId={receiptBusinessId} identity={{source:selected.source,id:selected.id}}/>:null}{selected.source==="universal"&&session.refundLines&&session.refund?<Button compact label="Refund receipt lines" onPress={()=>{setRefundSale(selected);setSelected(null);}}/>:null}<Button compact secondary label="Close" onPress={()=>setSelected(null)}/></ScrollView></View></Modal>:null}</View>;
}
