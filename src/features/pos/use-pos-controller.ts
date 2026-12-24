import {signalCompletedSale} from "./checkout-feedback";
import type {ProductSelectionResult} from "./barcode-lookup";
import { useMemo, useRef, useState } from "react";
import type { CartLine, Product, SaleMode } from "../../types";
import { completeSale } from "../../db/repository";
import { addCartLine, adjustCartQuantity, calculateProductSale, cartTotal, remainingStock, removeCartLine, type CartDirection } from "./cart";
import { createCheckoutCoordinator } from "./checkout";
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
  const coordinator = useRef(createCheckoutCoordinator(completeSale));
  const total = cartTotal(cart);
  const remaining = (product: Product) => remainingStock(cart, product);
  const calculatorPreview = useMemo(() => {
    if (!selected) return null;
    try { return calculateProductSale(selected, mode, Number(qty)); }
    catch { return null; }
  }, [selected, qty, mode]);
  const calculatorPresets = mode === "KILO" ? ["0.25", "0.5", "0.75", "1", "2", "5"]
    : mode === "SACK" ? ["1", "2", "3", "5"] : ["20", "50", "100", "200"];
  const calculatorExceedsStock = !!selected && !!calculatorPreview && calculatorPreview.quantityKg > remaining(selected);

  function selectProduct(product: Product):ProductSelectionResult {
    if(checkoutLock.current||checkoutOpen||selectedRef.current)return "rejected";
    if(refreshBlocked.current){notify("Reopen the app to refresh saved stock before selling.","warning");return "rejected";}
    if(remainingStock(cartRef.current,product)<=0){notify("No remaining stock for "+product.name+".","warning");return "rejected";}
    setSelected(product); setQty("0"); setSaleMode("KILO");
    return "options";
  }
  function addLine() {
    const product=selectedRef.current;
    if (!product || checkoutLock.current || checkoutOpen || refreshBlocked.current) return;
    try {
      replaceCart(addCartLine(cartRef.current, product, mode, Number(qty)));
      setSelected(null);
    } catch (error) { notify(String(error), "warning"); }
  }
  function adjustCartLine(line: CartLine, direction: CartDirection) {
    if (checkoutLock.current||checkoutOpen||refreshBlocked.current) return;
    try {
      const before=cartRef.current;
      const current=before.find(v=>matchesCartLine(v,line));if(!current)return;
      const next=adjustCartQuantity(before,current,direction);
      replaceCart(next,next.length===before.length-1?current.product.name:undefined);
    }
    catch (error) { notify(String(error), "warning"); }
  }
  function clearCart() { if (!checkoutLock.current) replaceCart([]); }
  function removeLine(line: CartLine) {
    if(checkoutLock.current||checkoutOpen||refreshBlocked.current)return;
    const before=cartRef.current,current=before.find(v=>v===line);
    if(!current)return;
    replaceCart(removeCartLine(before,current),current.product.name);
  }
  function undoRemoved(){
    if(checkoutLock.current||checkoutOpen||refreshBlocked.current)return;
    const next=removal.take(cartRef.current);
    if(next)replaceCart(next);
  }
  function openCheckout() {
    if (!cartRef.current.length || checkoutLock.current || refreshBlocked.current || selectedRef.current) return;
    removal.discard();
    setTender(cartTotal(cartRef.current).toFixed(2)); setCheckoutOpen(true);
  }
  function closeCheckout() {
    if (!checkoutLock.current) setCheckoutOpen(false);
  }
  async function submitCheckout(): Promise<void> {
    if (checkoutLock.current||refreshBlocked.current) return;
    checkoutLock.current = true;
    setCheckoutSubmitting(true);
    try {
      const result = await coordinator.current(businessId, cartRef.current, Number(tender));
      if (result.status === "error") { notify(String(result.error), "error"); return; }
      if (result.status === "busy") return;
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
    } finally {
      checkoutLock.current = false;
      setCheckoutSubmitting(false);
    }
  }
  return {
    cart, selected, setSelected, qty, setQty, mode, setSaleMode, tender, setTender,
    checkoutOpen, checkoutSubmitting, total, remaining, calculatorPreview, calculatorPresets,
    calculatorExceedsStock, selectProduct, addLine, adjustCartLine, clearCart, removeLine,
    openCheckout, closeCheckout, submitCheckout,
    undoName:removal.label,undoRemoved,discardUndo:removal.discard,
  };
}
