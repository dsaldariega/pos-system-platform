import React,{useEffect,useState} from "react";
import {ActivityIndicator,Text,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {getDb} from "../db/database";
import {createCanonicalSession,type CanonicalSession} from "../db/canonical-session";
import {serializeWrite} from "../db/write-queue";
import type {BusinessDefinition} from "../business/types";
import {useTheme} from "../context/theme";
import {CanonicalPosScreen} from "./canonical-pos-screen";
export function CanonicalHost({business,restart,refreshProfile}:{business:BusinessDefinition;restart:()=>void;refreshProfile:()=>Promise<void>}){
 const {colors:C}=useTheme();const [session,setSession]=useState<CanonicalSession|null>(null),[error,setError]=useState("");
 useEffect(()=>{let active=true;getDb().then(db=>{if(active)setSession(createCanonicalSession(db,business.profile.id,serializeWrite));}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[business.profile.id]);
 return <SafeAreaView style={{flex:1,backgroundColor:C.bg}}>{session?<CanonicalPosScreen session={session} newRequestId={async()=>serializeWrite(async()=>{const db=await getDb();const row=await db.getFirstAsync<{id:string}>("SELECT lower(hex(randomblob(16))) id");if(!row)throw Error("Unable to generate request ID.");return row.id;})} business={business} restart={restart} refreshProfile={refreshProfile}/>:<View style={{flex:1,justifyContent:"center",alignItems:"center"}}>{error?<Text style={{color:C.red}}>{error}</Text>:<ActivityIndicator color={C.primary}/>}</View>}</SafeAreaView>;
}
