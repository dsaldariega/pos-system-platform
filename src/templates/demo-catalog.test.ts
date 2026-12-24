import {generateDemoHistory} from "./demo-history";
import test from "node:test";
import assert from "node:assert/strict";
import {demoCatalog} from "./demo-catalog";
import {validateAgriVetProduct} from "./agrivet-product";
test("demo catalog contains 80 uniquely identified valid products",()=>{
 const rows=demoCatalog();assert.equal(rows.length,80);assert.equal(new Set(rows.map(p=>p.sku)).size,80);assert.equal(new Set(rows.map(p=>p.name)).size,80);
 for(const p of rows){validateAgriVetProduct(p);assert.ok(p.sku.startsWith("DEMO-"));}
});

test("two years of sample transactions reconcile stock, sale totals and tender",()=>{
 const products=demoCatalog(),sales=generateDemoHistory(products,new Date("2026-12-24T16:00:00Z")),stock=products.map(p=>p.stock_qty);
 assert.ok(sales.length>2000);assert.ok(sales.length<5200);assert.equal(new Set(sales.map(s=>s.invoice)).size,sales.length);
 assert.ok(Date.parse(sales.at(-1)!.date.replace(" ","T")+"Z")-Date.parse(sales[0].date.replace(" ","T")+"Z")>720*86400000);
 for(const s of sales){assert.equal(Math.round(s.total*100),s.lines.reduce((n,l)=>n+Math.round(l.lineTotal*100),0));assert.equal(Math.round((s.tender-s.total)*100),Math.round(s.change*100));for(const l of s.lines){assert.equal(Math.round((stock[l.index]+l.restock)*1000),Math.round(l.before*1000));assert.equal(Math.round((l.before-l.quantityKg)*1000),Math.round(l.after*1000));assert.ok(l.after>=0);stock[l.index]=l.after;}}
});
