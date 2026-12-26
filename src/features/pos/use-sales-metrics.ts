import {useEffect,useState,useCallback} from "react";
import {AppState} from "react-native";
import type {CanonicalSession} from "../../db/canonical-session";
import type {SalesMetrics} from "../../db/history-query";
import {localDateKey} from "./report-period";
export type SalesMetricsState={status:"loading"}|{status:"ready";data:SalesMetrics}|{status:"error";message:string};
export function useSalesMetrics(session:CanonicalSession,revision:number){
 const [attempt,setAttempt]=useState(0);
 const [result,setResult]=useState<{session:CanonicalSession;revision:number;attempt:number;state:SalesMetricsState}|null>(null);
 const refresh=useCallback(()=>setAttempt(v=>v+1),[]);
 useEffect(()=>{
  let day=localDateKey(new Date());
  const check=()=>{const next=localDateKey(new Date());if(next!==day){day=next;refresh();}};
  const timer=setInterval(check,30000);
  const sub=AppState.addEventListener("change",state=>{if(state==="active"){day=localDateKey(new Date());refresh();}});
  return()=>{clearInterval(timer);sub.remove();};
 },[session,refresh]);
 useEffect(()=>{
  let active=true;
  session.salesMetrics().then(data=>{if(active)setResult({session,revision,attempt,state:{status:"ready",data}});}).catch(e=>{if(active)setResult({session,revision,attempt,state:{status:"error",message:String(e)}});});
  return()=>{active=false;};
 },[session,revision,attempt]);
 const state:SalesMetricsState=result&&result.session===session&&result.revision===revision&&result.attempt===attempt?result.state:{status:"loading"};
 return {state,refresh,attempt};
}
