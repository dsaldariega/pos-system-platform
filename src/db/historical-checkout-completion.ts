import type {CheckoutDatabase} from "./universal-checkout";
import type {Product} from "../types";
import {assertLegacyLineQuote} from "../features/pos/legacy-line-validation";
import {readLegacyPending,resolveLegacyPending} from "./legacy-checkout-recovery";
const kg=(n:number)=>n.toFixed(2)+" kg";
const cash=(n:number)=>"₱"+n.toFixed(2);

/** Recovery only. The caller owns the shared write queue and a single transaction.
 * No new request, cart, price or payment can be supplied by a caller. */
export async function recoverPersistedCheckout(d:CheckoutDatabase,businessId:string,requestId:string,action:"recover"|"cancel"):Promise<string|null>{
 if(action!=="recover"&&action!=="cancel")throw Error("Invalid recovery action.");
 const pending=await readLegacyPending(d,businessId);
 if(!pending||pending.requestId!==requestId)throw Error("Pending checkout changed. Reload recovery.");
 const {lines,tender}=pending;
 const saved=await d.getFirstAsync<{invoice:string;request_json:string}>("SELECT invoice,request_json FROM legacy_checkout_receipts WHERE business_id=? AND request_id=?",[businessId,requestId]);
 if(saved){
  if(action==="cancel")throw Error("This sale is already saved. Acknowledge its receipt instead.");
  if(saved.request_json!==JSON.stringify({requestId,lines,tender})||!await d.getFirstAsync("SELECT id FROM sales WHERE business_id=? AND invoice_no=?",[businessId,saved.invoice]))throw Error("Saved checkout receipt does not match historical data.");
  await resolveLegacyPending(d,businessId,requestId,false);return saved.invoice;
 }
 if(action==="cancel"){await resolveLegacyPending(d,businessId,requestId,true);return null;}
 if(action!=="recover")throw Error("Invalid recovery action.");
 const totalCents=lines.reduce((a,l)=>a+Math.round(l.lineTotal*100),0),total=totalCents/100;
 if(!Number.isSafeInteger(totalCents)||total<=0||!Number.isFinite(tender)||!Number.isSafeInteger(Math.round(tender*100)))throw Error("Order amount outside supported range.");
 const amountTendered=Number(tender.toFixed(2));if(amountTendered<total)throw Error("Insufficient payment.");
 let invoice="";
    let stamp=Date.now();
    while(await d.getFirstAsync("SELECT id FROM sales WHERE invoice_no=?",["AV-"+stamp]))stamp++;
    invoice="AV-"+stamp;
    const requestedByProduct = new Map<number, number>();
    for (const l of lines) {
      assertLegacyLineQuote(l);
      requestedByProduct.set(
        l.product.id,
        (requestedByProduct.get(l.product.id) || 0) + l.quantityKg,
      );
    }
    for (const [productId, requestedKg] of requestedByProduct) {
      const p = await d.getFirstAsync<Product>(
        "SELECT * FROM products WHERE id=? AND business_id=?",
        [productId, businessId],
      );
      if (!p || p.stock_qty + 1e-8 < requestedKg)
        throw Error("Insufficient stock for " + (p?.name || "product"));
      for(const line of lines.filter(l=>l.product.id===productId)){
        const expected=line.saleMode==="SACK"?p.sack_price:p.price_per_kg;
        if(line.unitPrice!==expected||(line.saleMode==="SACK"&&line.product.sack_kg!==p.sack_kg)||(line.saleMode==="PESO"&&!p.allow_peso_sale))throw Error("Product pricing or selling options changed for "+p.name+". Recover with the original application or cancel only after verifying payment.");
      }
    }
    await d.runAsync(
      "INSERT INTO sales(business_id,invoice_no,subtotal,total_amount,amount_tendered,change_amount) VALUES(?,?,?,?,?,?)",
      [businessId, invoice, total, total, amountTendered, Number((amountTendered - total).toFixed(2))],
    );
    const sale=await d.getFirstAsync<{id:number}>("SELECT id FROM sales WHERE business_id=? AND invoice_no=?",[businessId,invoice]);
    if(!sale)throw Error("Recovered sale identity missing.");
    for (const l of lines) {
      const p = await d.getFirstAsync<Product>(
        "SELECT * FROM products WHERE id=? AND business_id=?",
        [l.product.id, businessId],
      );
      const after = Math.max(0,(p?.stock_qty || 0) - l.quantityKg);
      await d.runAsync(
        "INSERT INTO sale_items(business_id,sale_id,product_id,product_name,category,sale_mode,quantity_kg,unit_price,line_total) VALUES(?,?,?,?,?,?,?,?,?)",
        [
          businessId,
          sale.id,
          l.product.id,
          l.product.name,
          l.product.category,
          l.saleMode,
          l.quantityKg,
          l.unitPrice,
          l.lineTotal,
        ],
      );
      await d.runAsync(
        "UPDATE products SET stock_qty=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND business_id=?",
        [after, l.product.id, businessId],
      );
      await d.runAsync(
        "INSERT INTO audit_logs(business_id,action_type,product_id,product_name,reference_no,old_value,new_value,delta_display,details) VALUES(?,?,?,?,?,?,?,?,?)",
        [
          businessId,
          "SALE",
          l.product.id,
          l.product.name,
          invoice,
          kg(p?.stock_qty || 0),
          kg(after),
          "-" + l.quantityKg.toFixed(2) + " kg",
          "POS checkout " + invoice + " · " + cash(l.lineTotal),
        ],
      );
    }
    await d.runAsync("INSERT INTO legacy_checkout_receipts(business_id,request_id,invoice,request_json) VALUES(?,?,?,?)",[businessId,requestId,invoice,JSON.stringify({requestId,lines,tender})]);
 await resolveLegacyPending(d,businessId,requestId,false);
 return invoice;
}
