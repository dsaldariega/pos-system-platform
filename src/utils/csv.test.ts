import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv } from "./csv";
test("CSV parser preserves commas and escaped quotes in quoted fields", () => {
  const rows = parseCsv(
    'name,subcategory,stock_base\nReady Mix,"Grains, Seeds & Mixes",12\n"Dog ""Special""","Adult, All Ages",3',
  );
  assert.equal(rows[1][1], "Grains, Seeds & Mixes");
  assert.equal(rows[2][0], 'Dog "Special"');
  assert.equal(rows[2][1], "Adult, All Ages");
});

test("CSV parser handles a UTF-8 BOM before the first header", () => {
  const rows = parseCsv("\uFEFFname,stock_qty\nReady Mix,12");
  assert.equal(rows[0][0], "name");
  assert.equal(rows[1][0], "Ready Mix");
});
