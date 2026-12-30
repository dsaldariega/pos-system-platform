import {parseLegacyDecimal} from "../../utils/input-validation";
import {signalCompletedSale} from "./checkout-feedback";
import type {ProductSelectionResult} from "./barcode-lookup";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CartLine, Product, SaleMode } from "../../types";
import { completeSale,loadLegacyPending,prepareLegacyCheckout,resolveLegacyCheckout,newLegacyRequestId } from "../../db/repository";
import { addCartLine, adjustCartQuantity, calculateProductSale, cartTotal, remainingStock, removeCartLine, type CartDirection } from "./cart";
import type {LegacyPending} from "../../db/legacy-checkout-recovery";
import {useCartRemovalUndo} from "./use-cart-removal-undo";
import {matchesCartLine} from "./cart";

type Notify = (message: string, type?: "success" | "warning" | "error" | "info") => void;

export function usePosController(businessId: string, reload: () => Promise<void>, notify: Notify) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [selected, setSelectedState] = useState<Product | null>(null);
  const selectedRef=useRef<Product|null>(null);
  function setSelected(value:Product|null){selectedRef.current=value;setSelectedState(value);}
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);
  const [qty, setQty] = useState("0");
  const [mode, setSaleMode] = useState<SaleMode>("KILO");
  const [tender, setTender] = useState("0");
  const checkoutLock = useRef(false);
  const refreshBlocked=useRef(false);
  const cartRef = useRef<CartLine[]>([]);
  const removal=useCartRemovalUndo<CartLine>();
  function replaceCart(next: CartLine[],removedName?:string) {
    if(removedName)removal.remember(cartRef.current,next,removedName);
    else removal.discard();
    cartRef.current = next;
    setCart(next);
  }
  const pending=useRef<LegacyPending|null>(null);
  const [recovering,setRecovering]=useState(true),[recoveryError,setRecoveryError]=useState(""),[hasPending,setHasPending]=useState(false);
  const [recoveryAttempt,setRecoveryAttempt]=useState(0);
  useEffect(()=>{let active=true;setRecovering(true);setRecoveryError("");
    loadLegacyPending(businessId).then(p=>{if(!active)return;pending.current=p;setHasPending(!!p);if(p){replaceCart(p.lines);setTender(String(p.tender));setCheckoutOpen(true);}}).catch(e=>{if(active)setRecoveryError(String(e));}).finally(()=>{if(active)setRecovering(false);});
    return()=>{active=false;};
  },[businessId,recoveryAttempt]);
  const blocked=()=>recovering||!!recoveryError||!!pending.current;
  async function cancelPending(){
    if(checkoutLock.current||!pending.current)return;
    checkoutLock.current=true;setCheckoutSubmitting(true);
    try{await resolveLegacyCheckout(businessId,pending.current.requestId,true);pending.current=null;setHasPending(false);replaceCart([]);setCheckoutOpen(false);setTender("0");}
    catch(e){notify(String(e),"warning");}
    finally{checkoutLock.current=false;setCheckoutSubmitting(false);}
  }
  const total = cartTotal(cart);
  const remaining = (product: Product) => remainingStock(cart, product);
  const calculatorPreview = useMemo(() => {
    if (!selected) return null;
    try { return calculateProductSale(selected, mode, parseLegacyDecimal(qty)); }
    catch { return null; }
  }, [selected, qty, mode]);
  const calculatorPresets = mode === "KILO" ? ["0.25", "0.5", "0.75", "1", "2", "5"]
    : mode === "SACK" ? ["1", "2", "3", "5"] : ["20", "50", "100", "200"];
  const calculatorExceedsStock = !!selected && !!calculatorPreview && calculatorPreview.quantityKg > remaining(selected);

  function selectProduct(product: Product):ProductSelectionResult {
    if(blocked()||checkoutLock.current||checkoutOpen||selectedRef.current)return "rejected";
    if(refreshBlocked.current){notify("Reopen the app to refresh saved stock before selling.","warning");return "rejected";}
    if(remainingStock(cartRef.current,product)<=0){notify("No remaining stock for "+product.name+".","warning");return "rejected";}
    setSelected(product); setQty("0"); setSaleMode("KILO");
    return "options";
  }
  function addLine() {
    const product=selectedRef.current;
    if (blocked() || !product || checkoutLock.current || checkoutOpen || refreshBlocked.current) return;
    try {
      replaceCart(addCartLine(cartRef.current, product, mode, parseLegacyDecimal(qty)));
      setSelected(null);
    } catch (error) { notify(String(error), "warning"); }
  }
  function adjustCartLine(line: CartLine, direction: CartDirection) {
    if (blocked()||checkoutLock.current||checkoutOpen||refreshBlocked.current) return;
    try {
      const before=cartRef.current;
      const current=before.find(v=>matchesCartLine(v,line));if(!current)return;
      const next=adjustCartQuantity(before,current,direction);
      replaceCart(next,next.length===before.length-1?current.product.name:undefined);
    }
    catch (error) { notify(String(error), "warning"); }
  }
  function clearCart() { if (!blocked()&&!checkoutLock.current&&!checkoutOpen) replaceCart([]); }
  function removeLine(line: CartLine) {
    if(blocked()||checkoutLock.current||checkoutOpen||refreshBlocked.current)return;
    const before=cartRef.current,current=before.find(v=>v===line);
    if(!current)return;
    replaceCart(removeCartLine(before,current),current.product.name);
  }
  function undoRemoved(){
    if(blocked()||checkoutLock.current||checkoutOpen||refreshBlocked.current)return;
    const next=removal.take(cartRef.current);
    if(next)replaceCart(next);
  }
  function openCheckout() {
    if (blocked() || !cartRef.current.length || checkoutLock.current || refreshBlocked.current || selectedRef.current) return;
    removal.discard();
    setTender(cartTotal(cartRef.current).toFixed(2)); setCheckoutOpen(true);
  }
  function closeCheckout() {
    if (!blocked()&&!checkoutLock.current) setCheckoutOpen(false);
  }
  async function submitCheckout(): Promise<void> {
    if (recovering||recoveryError||checkoutLock.current||refreshBlocked.current) return;
    checkoutLock.current = true;
    setCheckoutSubmitting(true);
    try {
      if(!pending.current){
        const p={requestId:await newLegacyRequestId(),lines:cartRef.current,tender:parseLegacyDecimal(tender,true)};
        await prepareLegacyCheckout(businessId,p);
        pending.current=p;setHasPending(true);
      }
      const p=pending.current;
      const invoice=await completeSale(businessId,p.lines,p.tender,p.requestId);
      await resolveLegacyCheckout(businessId,p.requestId);
      pending.current=null;setHasPending(false);
      const result={invoice};
      setCheckoutOpen(false);
      replaceCart([]);
      void signalCompletedSale(businessId);
      // Persistence succeeded: a refresh failure must not be reported as a failed sale.
      try {
        await reload();
        notify("Sale " + result.invoice + " completed and stock deducted.", "success");
      } catch {
        refreshBlocked.current=true;
        notify("Sale " + result.invoice + " saved, but refresh failed. Reopen the app before selling again.", "warning");
      }
    } catch(error) {
      // If prepare/commit acknowledgement was interrupted, re-read durable state before allowing edits.
      try{const saved=await loadLegacyPending(businessId);pending.current=saved;setHasPending(!!saved);if(saved){replaceCart(saved.lines);setTender(String(saved.tender));setCheckoutOpen(true);}}
      catch(e){setRecoveryError(String(e));}
      notify(String(error),"error");
    } finally {
      checkoutLock.current = false;
      setCheckoutSubmitting(false);
    }
  }
  return {
    cart, selected, setSelected, qty, setQty, mode, setSaleMode, tender, setTender,
    checkoutOpen, checkoutSubmitting, total, remaining, calculatorPreview, calculatorPresets,
    calculatorExceedsStock, selectProduct, addLine, adjustCartLine, clearCart, removeLine,
    openCheckout, closeCheckout, submitCheckout,hasPending,recovering,recoveryError,cancelPending,retryRecovery:()=>setRecoveryAttempt(n=>n+1),
    undoName:removal.label,undoRemoved,discardUndo:removal.discard,
  };
}
