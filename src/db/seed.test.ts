import { test } from "node:test";
import assert from "node:assert/strict";
import { SEED_PRODUCTS } from "./seed";

test("catalog contains exactly 60 products in the requested categories", () => {
  assert.equal(SEED_PRODUCTS.length, 60);
  assert.equal(
    SEED_PRODUCTS.filter((p) => p.category === "Cat Food").length,
    16,
  );
  assert.equal(
    SEED_PRODUCTS.filter((p) => p.category === "Dog Food").length,
    13,
  );
  assert.equal(
    SEED_PRODUCTS.filter((p) => p.category === "Chicken Feeds").length,
    31,
  );
  assert.equal(
    new Set(SEED_PRODUCTS.map((p) => p.name.toLowerCase())).size,
    60,
  );
  assert.ok(
    SEED_PRODUCTS.filter((p) => p.category !== "Chicken Feeds").every(
      (p) => p.sackKg === 20,
    ),
  );
  assert.ok(
    SEED_PRODUCTS.filter((p) => p.category === "Chicken Feeds").every(
      (p) => p.sackKg === 50,
    ),
  );
  assert.ok(SEED_PRODUCTS.every((p) => p.lowStockThreshold === 25));
});

test("Ready Mix is the canonical feed name", () => {
  assert.ok(SEED_PRODUCTS.some((p) => p.name === "Ready Mix"));
  assert.ok(!SEED_PRODUCTS.some((p) => /reddys? mix/i.test(p.name)));
});
