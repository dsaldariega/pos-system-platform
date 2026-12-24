import React,{useMemo} from "react";
import {View} from "react-native";
import {CanonicalReportsScreen} from "./canonical-reports-screen";
import {createHistoryRepository} from "../db/history-repository";
import type {ScreenViewModel} from "./screen-props";
export function ReportsScreen({screenProps:p}:{screenProps:ScreenViewModel}){
 const session=useMemo(()=>createHistoryRepository(p.businessId),[p.businessId]);
 return <View style={{flex:1,minHeight:0,padding:12}}><CanonicalReportsScreen session={session} catalogCount={p.items.length} onViewActivity={()=>p.setTab("Activity")}/></View>;
}
