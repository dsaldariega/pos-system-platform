import test from "node:test";
import assert from "node:assert/strict";
import {formatActivityKind} from "./activity-presentation";
test("activity labels use consistent title case without changing stored codes",()=>{
 assert.equal(formatActivityKind("STOCK_ADJUST"),"Stock Adjust");
 assert.equal(formatActivityKind("product_create"),"Product Create");
 assert.equal(formatActivityKind("sale"),"Sale");
 assert.equal(formatActivityKind("  price_update "),"Price Update");
 assert.equal(formatActivityKind("All"),"All");
 assert.equal(formatActivityKind(""),"—");
});
