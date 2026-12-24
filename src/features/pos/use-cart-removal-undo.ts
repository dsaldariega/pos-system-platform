import {useCallback,useRef,useState} from "react";
import {createRemovalUndo,restoreRemoval,type RemovalUndo} from "./cart-removal-undo";
export function useCartRemovalUndo<T>(){
 const ref=useRef<RemovalUndo<T>|null>(null);
 const [label,setLabel]=useState<string|null>(null);
 const discard=useCallback(()=>{ref.current=null;setLabel(null);},[]);
 function remember(before:T[],after:T[],name:string){
  ref.current=createRemovalUndo(before,after,name);
  setLabel(ref.current?.label??null);
 }
 function take(current:T[]){
  const next=restoreRemoval(ref.current,current);
  discard();
  return next;
 }
 return {label,discard,remember,take};
}
