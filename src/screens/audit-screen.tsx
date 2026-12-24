import React,{useMemo} from "react";
import {View} from "react-native";
import {ScreenHeader} from "@/components/ui";
import type {ScreenViewModel} from "@/screens/screen-props";
import {CanonicalReportsScreen} from "./canonical-reports-screen";
import {createHistoryRepository} from "../db/history-repository";
export function AuditScreen({screenProps:p}:{screenProps:ScreenViewModel}){
 const session=useMemo(()=>createHistoryRepository(p.businessId),[p.businessId]);
 return <View style={{flex:1,minHeight:0,padding:12,gap:8}}><CanonicalReportsScreen session={session} activity header={<ScreenHeader title="Activity" description="A traceable history of inventory and sales activity."/>}/></View>;
}
