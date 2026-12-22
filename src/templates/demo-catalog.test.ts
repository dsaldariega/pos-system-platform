import test from "node:test";
import assert from "node:assert/strict";
import {demoCatalog} from "./demo-catalog";
import {validateAgriVetProduct} from "./agrivet-product";
test("demo catalog contains 30 uniquely identified valid products",()=>{
 const rows=demoCatalog();assert.equal(rows.length,30);assert.equal(new Set(rows.map(p=>p.sku)).size,30);assert.equal(new Set(rows.map(p=>p.name)).size,30);
 for(const p of rows){validateAgriVetProduct(p);assert.ok(p.sku.startsWith("DEMO-"));}
});
