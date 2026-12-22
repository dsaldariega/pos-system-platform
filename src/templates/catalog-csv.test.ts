import test from "node:test";
import assert from "node:assert/strict";
import { CATALOG_CSV_TEMPLATE,parseCatalogCsv } from "./catalog-csv";
const row="P1,Feed,Custom feed,,40,20,750,,,,,";
test("optional stock defaults to zero and independent sack price is preserved",()=>{
 const [p]=parseCatalogCsv(CATALOG_CSV_TEMPLATE+row);
 assert.equal(p.stock_qty,0);assert.equal(p.sack_price,750);assert.equal(p.low_stock_threshold,25);assert.equal(p.category,"Custom feed");
});
test("duplicate and invalid rows reject the entire catalog",()=>{
 assert.throws(()=>parseCatalogCsv(CATALOG_CSV_TEMPLATE+row+"\n"+row),/Duplicate/);
 assert.throws(()=>parseCatalogCsv(CATALOG_CSV_TEMPLATE+row.replace(",40,",",-40,")),/decimal/);
 assert.throws(()=>parseCatalogCsv(CATALOG_CSV_TEMPLATE),/no products/);
});
