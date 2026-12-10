import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateKg, calculateSale, assertStockAvailable } from "./sales";

test("Kilo, Sack and Peso inputs convert to kilograms", () => {
  assert.equal(calculateKg(2, "KILO", 40), 2);
  assert.equal(calculateKg(1, "SACK", 40), 50);
  assert.equal(calculateKg(1, "SACK", 40, 20), 20);
  assert.equal(calculateKg(200, "PESO", 40), 5);
  assert.equal(calculateKg(100, "PESO", 42), 2.381);
});
test("sale totals follow the selected sale mode and configured sack price", () => {
  assert.deepEqual(calculateSale(2, "KILO", 40, 20, 750), {
    quantityKg: 2,
    lineTotal: 80,
    unitPrice: 40,
  });
  assert.deepEqual(calculateSale(2, "SACK", 40, 20, 750), {
    quantityKg: 40,
    lineTotal: 1500,
    unitPrice: 750,
  });
  assert.deepEqual(calculateSale(200, "PESO", 40, 20, 750), {
    quantityKg: 5,
    lineTotal: 200,
    unitPrice: 40,
  });
});
test("invalid quantities, sack sizes and zero-price Peso mode are rejected", () => {
  assert.throws(() => calculateKg(0, "KILO", 40));
  assert.throws(() => calculateKg(100, "PESO", 0));
  assert.throws(() => calculateKg(1, "SACK", 40, 0));
  assert.throws(() => calculateSale(1, "SACK", 40, 20, -1));
});
test("stock validation prevents overselling but accepts exact stock", () => {
  assert.doesNotThrow(() => assertStockAvailable(5, 5));
  assert.throws(() => assertStockAvailable(5.01, 5));
  assert.throws(() => assertStockAvailable(0, 5));
  assert.throws(() => assertStockAvailable(-1, 5));
  assert.throws(() => assertStockAvailable(Number.NaN, 5));
});
