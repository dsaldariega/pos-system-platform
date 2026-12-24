import React from "react";
import {ScrollView} from "react-native";
import {ScreenHeader} from "@/components/ui";
import {CategorySalesPanel} from "@/components/category-sales-panel";
import {SalesHistoryTable} from "@/components/sales-history-table";
import {DashboardSummary,DashboardStockWarnings} from "@/components/dashboard-summary";
import type {ScreenViewModel} from "@/screens/screen-props";
export function DashboardScreen({screenProps:p}:{screenProps:ScreenViewModel}){
 const {items,setTab,stats,sales,categorySales,stockAlerts,money}=p;
 const metrics=typeof stats.today==="number"?{today:stats.today,yesterday:stats.yesterday,month:stats.month,previousMonth:stats.previousMonth,count:stats.count,out:stats.sealed,low:stats.low,products:items.length}:null;
 return <ScrollView contentContainerStyle={{padding:12,gap:10}}><ScreenHeader title="Dashboard"/>
 <DashboardSummary metrics={metrics} money={money}/>
 <CategorySalesPanel categorySales={categorySales} money={money}/>
 <DashboardStockWarnings alerts={stockAlerts.map(v=>({id:v.id,name:v.name,sku:v.sku,stockLabel:v.stock_qty.toFixed(2)+" kg",thresholdLabel:v.low_stock_threshold.toFixed(2)+" kg",out:v.stock_qty<=0}))} out={stats.sealed||0} low={stats.low||0} total={items.length} onInventory={()=>setTab("Inventory")}/>
 <SalesHistoryTable sales={sales} limit={8} onViewAudit={()=>setTab("Activity")} onViewReport={()=>setTab("Reports")}/>
 </ScrollView>;
}
