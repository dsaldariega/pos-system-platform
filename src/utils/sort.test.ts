import { test } from "node:test";
import assert from "node:assert/strict";
import { sortProducts } from "./sort";
import type { Product } from "@/types";
const product = (id: number, name: string, price: number, stock: number) =>
  ({ id, name, price_per_kg: price, stock_qty: stock }) as Product;
const items = [
  product(1, "Zulu", 10, 0),
  product(2, "Alpha", 20, 5),
  product(3, "Beta", 5, 2),
];
test("default name sort is alphabetical", () =>
  assert.deepEqual(
    sortProducts(items, "name_asc").map((p) => p.name),
    ["Alpha", "Beta", "Zulu"],
  ));
test("available first keeps sealed products last", () =>
  assert.deepEqual(
    sortProducts(items, "available_first").map((p) => p.name),
    ["Alpha", "Beta", "Zulu"],
  ));
test("price and stock sorts honor direction", () => {
  assert.deepEqual(
    sortProducts(items, "price_asc").map((p) => p.name),
    ["Beta", "Zulu", "Alpha"],
  );
  assert.deepEqual(
    sortProducts(items, "stock_desc").map((p) => p.name),
    ["Alpha", "Beta", "Zulu"],
  );
});
