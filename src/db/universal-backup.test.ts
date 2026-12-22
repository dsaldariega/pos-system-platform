import test from "node:test";
import assert from "node:assert/strict";
import {emptyUniversalTables,validateUniversalTables} from "./universal-backup";
import {previewLegacyCatalog} from "./legacy-conversion";
const legacy={business_id:"b",id:7,sku:"A",name:"Feed",category:"Cat Food",stock_qty:12.5,low_stock_threshold:2,price_per_kg:130,sack_price:2400,sack_kg:20};
test("conversion preview retains stock and independent prices without modifying legacy",()=>{
 const t=previewLegacyCatalog("b",[legacy],"2026-12-23");
 assert.equal(t.universal_products[0].stock_units,12500);
 assert.equal(t.selling_options[1].price_centavos,240000);
 assert.equal(t.stock_movements[0].balance_after,12500);
 assert.equal(legacy.stock_qty,12.5);
 assert.throws(()=>previewLegacyCatalog("b",[{...legacy,stock_qty:1.23456}],"2026-12-23"));
});
test("backup rejects ownership violations and non-reconciled stock",()=>{
 const t=previewLegacyCatalog("b",[legacy],"2026-12-23");
 t.stock_movements[0].balance_after=1;assert.throws(()=>validateUniversalTables(t,"b"),/balance/);
 const u=previewLegacyCatalog("b",[legacy],"2026-12-23");
 u.selling_options[0].business_id="other";assert.throws(()=>validateUniversalTables(u,"b"),/ownership/);
});
test("universal backup requires sale line totals to match",()=>{
 const t=emptyUniversalTables();
 t.universal_sales.push({business_id:"b",id:1,request_id:"r",invoice_no:"UP-1",total_centavos:100,tender_centavos:100,change_centavos:0,created_at:"2026-12-23",request_payload:null});
 assert.throws(()=>validateUniversalTables(t,"b"),/total mismatch/);
});
