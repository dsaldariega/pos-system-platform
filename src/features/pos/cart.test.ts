import {assertLegacyLineQuote} from "./legacy-line-validation";
import {deliverCheckoutFeedback} from "./feedback-delivery";
import {filterQuickAccess} from "./quick-access";
import {findBarcodeProduct} from "./barcode-lookup";
import test from "node:test";
import assert from "node:assert/strict";
import type { Product } from "../../types";
import {calculateSale} from "../../utils/sales";
import type {CartLine} from "../../types";

const product: Product = {
  id: 1, sku: "FEED-1", name: "Feed", category: "Cat Food", subcategory: "Adult",
  price_per_kg: 40, sack_kg: 20, sack_price: 750, allow_peso_sale: 1,
  stock_qty: 30, low_stock_threshold: 5, image_uri: null, batch_number: null,
  expiry_date: null, created_at: "", updated_at: "",
};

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

test("historical merged quote payloads preserve original per-add rounding",()=>{
 const feed={...product,price_per_kg:133.33,stock_qty:1000,sack_kg:25.123,sack_price:1234.57};
 for(const [mode,input] of [["KILO",0.333],["PESO",10],["SACK",0.125]] as const){
  const quote=calculateSale(input,mode,feed.price_per_kg,feed.sack_kg,feed.sack_price);
  const line:CartLine={product:feed,saleMode:mode,quantityKg:quote.quantityKg*30,unitPrice:quote.unitPrice,lineTotal:Math.round(quote.lineTotal*100)*30/100,quoteInputs:Array(30).fill(input)};
  assert.doesNotThrow(()=>assertLegacyLineQuote(line));
  assert.throws(()=>assertLegacyLineQuote({...line,lineTotal:line.lineTotal+0.01}),/do not match/);
  assert.throws(()=>assertLegacyLineQuote({...line,quantityKg:line.quantityKg+0.001}),/do not match/);
  assert.throws(()=>assertLegacyLineQuote({...line,quoteInputs:[...line.quoteInputs!,0]}));
 }
 const older:CartLine={product,saleMode:"KILO",quantityKg:1,unitPrice:40,lineTotal:40};
 assert.doesNotThrow(()=>assertLegacyLineQuote(older));
});
