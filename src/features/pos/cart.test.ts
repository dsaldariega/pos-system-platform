import {assertLegacyLineQuote} from "./legacy-line-validation";
import {deliverCheckoutFeedback} from "./feedback-delivery";
import {filterQuickAccess} from "./quick-access";
import {findBarcodeProduct} from "./barcode-lookup";
import {createRemovalUndo,restoreRemoval} from "./cart-removal-undo";
import test from "node:test";
import assert from "node:assert/strict";
import type { Product } from "../../types";
import { addCartLine, adjustCartQuantity, cartTotal, remainingStock, removeCartLine } from "./cart";
import { createCheckoutCoordinator } from "./checkout";

const product: Product = {
  id: 1, sku: "FEED-1", name: "Feed", category: "Cat Food", subcategory: "Adult",
  price_per_kg: 40, sack_kg: 20, sack_price: 750, allow_peso_sale: 1,
  stock_qty: 30, low_stock_threshold: 5, image_uri: null, batch_number: null,
  expiry_date: null, created_at: "", updated_at: "",
};

test("cart merges same modes and reserves stock across different modes", () => {
  const a = addCartLine([], product, "KILO", 2);
  const b = addCartLine(a, product, "KILO", 1);
  const c = addCartLine(b, product, "SACK", 1);
  const d = addCartLine(c, product, "PESO", 200);
  assert.equal(a[0].quantityKg, 2);
  assert.equal(d.length, 3);
  assert.equal(cartTotal(d), 1070);
  assert.equal(remainingStock(d, product), 2);
  assert.throws(() => addCartLine(d, product, "KILO", 3), /remaining stock/);
});
test("quantity adjustment preserves mode-specific steps and sack price", () => {
  const a = addCartLine([], product, "SACK", 1);
  assert.equal(a[0].lineTotal, 750);
  assert.throws(() => adjustCartQuantity(a, a[0], "increase"), /remaining stock/);
  assert.deepEqual(adjustCartQuantity(a, a[0], "decrease"), []);
  const b = addCartLine([], product, "KILO", 1);
  const c = adjustCartQuantity(b, b[0], "increase");
  assert.equal(c[0].quantityKg, 1.25);
  assert.equal(c[0].lineTotal, 50);
  const d = adjustCartQuantity(c, b[0], "increase");
  assert.equal(d[0].quantityKg, 1.5);
  assert.deepEqual(removeCartLine(d, d[0]), []);
  const e = addCartLine([], product, "PESO", 100);
  assert.equal(adjustCartQuantity(e, e[0], "increase")[0].lineTotal, 110);
});
test("disabled peso mode cannot add a cart line", () => {
  assert.throws(() => addCartLine([], {...product, allow_peso_sale: 0}, "PESO", 100), /disabled/);
});
test("checkout rejects concurrent submission and allows retry after failure", async () => {
  let release!: (invoice: string) => void;
  let calls = 0;
  const checkout = createCheckoutCoordinator(async (businessId, lines, tender) => {
    calls++;
    assert.equal(businessId, "business-1");
    assert.equal(lines.length, 1);
    assert.equal(tender, 40);
    if (calls === 1) return new Promise<string>(resolve => { release = resolve; });
    if (calls === 2) throw new Error("Insufficient stock");
    return "AV-2";
  });
  const cart = addCartLine([], product, "KILO", 1);
  const pending = checkout("business-1", cart, 40);
  assert.deepEqual(await checkout("business-1", cart, 40), { status: "busy" });
  release("AV-1");
  assert.deepEqual(await pending, { status: "success", invoice: "AV-1" });
  assert.equal((await checkout("business-1", cart, 40)).status, "error");
  assert.deepEqual(await checkout("business-1", cart, 40), { status: "success", invoice: "AV-2" });
});

test("undo restores exact removed legacy line and order, including rounded values",()=>{
 const before=addCartLine(addCartLine([],product,"PESO",100),product,"SACK",1);
 const after=removeCartLine(before,before[0]);
 const undo=createRemovalUndo(before,after,product.name);
 assert.strictEqual(restoreRemoval(undo,after),before);
 assert.equal(cartTotal(restoreRemoval(undo,after)!),850);
 assert.equal(restoreRemoval(undo,[...after]),null);
 assert.equal(restoreRemoval(undo,addCartLine(after,product,"KILO",1)),null);
 const single=addCartLine([],product,"KILO",0.25);
 const empty=adjustCartQuantity(single,single[0],"decrease");
 assert.strictEqual(restoreRemoval(createRemovalUndo(single,empty,product.name),empty),single);
 assert.equal(createRemovalUndo(before,[],product.name),null);
});

test("SKU scan matches exactly across the catalog without losing leading zeros",()=>{
 const rows=[{sku:"001234",name:"First"},{sku:"1234",name:"Second"},{sku:"FEED-01",name:"Feed"}];
 assert.deepEqual(findBarcodeProduct(rows,"001234\r\n"),{status:"matched",product:rows[0]});
 assert.deepEqual(findBarcodeProduct(rows,"1234"),{status:"matched",product:rows[1]});
 assert.deepEqual(findBarcodeProduct(rows," feed-01 "),{status:"matched",product:rows[2]});
 assert.deepEqual(findBarcodeProduct(rows,"01234"),{status:"not-found"});
 assert.deepEqual(findBarcodeProduct(rows,"FEED"),{status:"not-found"});
 assert.deepEqual(findBarcodeProduct(rows," "),{status:"empty"});
 assert.deepEqual(findBarcodeProduct([...rows,{sku:"feed-01",name:"Duplicate"}],"FEED-01"),{status:"ambiguous"});
});

test("quick access intersects category/search results and recent rank without changing original order",()=>{
 const rows=[{id:3},{id:1},{id:2}],data={favorites:[1,3],recent:[2,3,99]};
 assert.deepEqual(filterQuickAccess(rows,"all",data),rows);
 assert.deepEqual(filterQuickAccess(rows,"favorites",data),[{id:3},{id:1}]);
 assert.deepEqual(filterQuickAccess(rows,"recent",data),[{id:2},{id:3}]);
 assert.deepEqual(filterQuickAccess(rows.slice(0,2),"recent",data),[{id:3}]);
 assert.deepEqual(rows,[{id:3},{id:1},{id:2}]);
});

test("checkout feedback defaults can be silent and failed channels cannot reject a saved sale",async()=>{
 let sounds=0,vibrations=0;
 const ports={sound:()=>{sounds++;throw Error("Audio unavailable");},vibration:()=>{vibrations++;}};
 assert.deepEqual(await deliverCheckoutFeedback({sound:false,vibration:false},ports),{sound:true,vibration:true});
 assert.equal(sounds,0);assert.equal(vibrations,0);
 assert.deepEqual(await deliverCheckoutFeedback({sound:true,vibration:true},ports),{sound:false,vibration:true});
 assert.equal(sounds,1);assert.equal(vibrations,1);
});

test("merged legacy quotes reconcile repeated per-add rounding without changing the displayed total",()=>{
 const feed={...product,price_per_kg:133.33,stock_qty:1000,sack_kg:25.123,sack_price:1234.57};
 for(const [mode,input] of [["KILO",0.333],["PESO",10],["SACK",0.125]] as const){
  let cart:ReturnType<typeof addCartLine>=[];
  const single=addCartLine([],feed,mode,input)[0];
  for(let i=0;i<30;i++)cart=addCartLine(cart,feed,mode,input);
  assert.equal(cart.length,1);assert.equal(cart[0].quoteInputs?.length,30);
  assert.equal(cartTotal(cart),Math.round(single.lineTotal*100)*30/100);
  assert.doesNotThrow(()=>assertLegacyLineQuote(cart[0]));
  assert.throws(()=>assertLegacyLineQuote({...cart[0],lineTotal:cart[0].lineTotal+0.01}),/do not match/);
  assert.throws(()=>assertLegacyLineQuote({...cart[0],quantityKg:cart[0].quantityKg+0.001}),/do not match/);
  assert.throws(()=>assertLegacyLineQuote({...cart[0],quoteInputs:[...cart[0].quoteInputs!,0]}));
  const adjusted=adjustCartQuantity(cart,cart[0],"increase");
  assert.equal(adjusted[0].quoteInputs?.length,1);assert.doesNotThrow(()=>assertLegacyLineQuote(adjusted[0]));
 }
 const older={...addCartLine([],product,"KILO",1)[0]};delete older.quoteInputs;
 assert.doesNotThrow(()=>assertLegacyLineQuote(older));
 assert.equal(addCartLine([older],product,"KILO",1)[0].quoteInputs,undefined);
});
