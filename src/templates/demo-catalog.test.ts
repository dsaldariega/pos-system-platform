import {generateDemoHistory,demoCalendarDay,demoTimestamp,DEMO_DAYS} from "./demo-history";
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

test("sample opening timestamp precedes all sales and history never extends into the future",()=>{
 const now=new Date(2026,11,24,16,45,0),start=demoTimestamp(demoCalendarDay(now,DEMO_DAYS-1)),end=demoTimestamp(now);
 const sales=generateDemoHistory(demoCatalog(),now);
 assert.ok(sales.length>2000);assert.ok(sales.every(s=>s.date>=start&&s.date<=end));
 for(let i=1;i<sales.length;i++)assert.ok(sales[i].date>=sales[i-1].date);
 assert.equal(demoCalendarDay(now,0).getHours(),0);
 assert.equal(new Set(sales.flatMap(s=>s.lines.map(l=>l.index))).size,80);
});
