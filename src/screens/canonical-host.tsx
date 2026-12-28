import React,{useEffect,useState} from "react";
import {View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {getDb} from "../db/database";
import {createCanonicalSession,type CanonicalSession} from "../db/canonical-session";
import {serializeWrite} from "../db/write-queue";
import type {BusinessDefinition} from "../business/types";
import {useTheme} from "../context/theme";
import {CanonicalPosScreen} from "./canonical-pos-screen";
import {Button,InlineNotice,LoadingNotice} from "../components/ui";
export function CanonicalHost({business,restart,refreshProfile}:{business:BusinessDefinition;restart:()=>void;refreshProfile:()=>Promise<void>}){
 const {colors:C}=useTheme();const [session,setSession]=useState<CanonicalSession|null>(null),[error,setError]=useState(""),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setError("");setSession(null);getDb().then(db=>{if(active)setSession(createCanonicalSession(db,business.profile.id,serializeWrite));}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[business.profile.id,attempt]);
 return <SafeAreaView style={{flex:1,backgroundColor:C.bg}}>{session?<CanonicalPosScreen session={session} newRequestId={async()=>serializeWrite(async()=>{const db=await getDb();const row=await db.getFirstAsync<{id:string}>("SELECT lower(hex(randomblob(16))) id");if(!row)throw Error("Unable to generate request ID.");return row.id;})} business={business} restart={restart} refreshProfile={refreshProfile}/>:<View style={{flex:1,justifyContent:"center",alignItems:"center",padding:16,gap:12}}>{error?<><InlineNotice tone="error" message={"Unable to open the POS session. "+error}/><Button label="Retry" onPress={()=>setAttempt(v=>v+1)}/></>:<LoadingNotice label="Opening POS session…"/>}</View>}</SafeAreaView>;
}
