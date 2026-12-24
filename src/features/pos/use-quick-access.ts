import {useEffect,useRef,useState} from "react";
import {loadQuickAccess,saveQuickFavorite} from "../../db/quick-access-repository";
import type {QuickAccessData} from "../../db/quick-access-core";
import type {QuickAccessMode} from "./quick-access";
const EMPTY:QuickAccessData={favorites:[],recent:[]};
/** Refresh on catalog reload, including successful checkout. Failures never block selling. */
export function useQuickAccess(businessId:string,items:readonly {id:number}[],active=true){
 const [state,setState]=useState<{scope:string;data:QuickAccessData}>({scope:businessId,data:EMPTY});
 const [mode,setMode]=useState<QuickAccessMode>("all");
 const [manageOpen,setManageOpen]=useState(false),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [revision,setRevision]=useState(0),lock=useRef(false),scope=useRef(businessId);
 scope.current=businessId;
 useEffect(()=>{
  setMode("all");setManageOpen(false);setState({scope:businessId,data:EMPTY});
 },[businessId]);
 useEffect(()=>{
  if(!active)return;
  let alive=true;setLoading(true);setError("");
  loadQuickAccess(businessId).then(data=>{if(alive)setState({scope:businessId,data});}).catch(e=>{if(alive)setError(e instanceof Error?e.message:String(e));}).finally(()=>{if(alive)setLoading(false);});
  return()=>{alive=false;};
 },[businessId,items,active,revision]);
 async function toggle(id:number,enabled:boolean){
  if(lock.current||loading||!active)return;
  lock.current=true;setBusy(true);setError("");
  try{
   const favorites=await saveQuickFavorite(businessId,id,enabled);
   if(scope.current===businessId)setState(s=>({scope:businessId,data:{recent:s.scope===businessId?s.data.recent:[],favorites}}));
  }catch(e){if(scope.current===businessId)setError(e instanceof Error?e.message:String(e));}
  finally{lock.current=false;setBusy(false);}
 }
 return {data:state.scope===businessId?state.data:EMPTY,mode,setMode,manageOpen,setManageOpen,busy,loading,error,toggle,retry:()=>setRevision(n=>n+1)};
}
