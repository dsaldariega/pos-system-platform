import test from "node:test";
import assert from "node:assert/strict";
import { createWriteQueue } from "./write-queue";
import { assertActiveBusiness } from "./business-scope";
import type { SQLiteDatabase } from "expo-sqlite";

test("operational write queue serializes work and recovers from failures", async () => {
  const enqueue = createWriteQueue();
  const events: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const first = enqueue(async () => { events.push("first-start"); await gate; events.push("first-end"); throw new Error("rollback"); });
  const observed = assert.rejects(first, /rollback/);
  const second = enqueue(async () => { events.push("second"); return 7; });
  await Promise.resolve();
  assert.deepEqual(events, ["first-start"]);
  release();
  await observed;
  assert.equal(await second, 7);
  assert.deepEqual(events, ["first-start", "first-end", "second"]);
});

function dbWith(ids: string[]): Pick<SQLiteDatabase, "getAllAsync"> {
  return { getAllAsync: (async () => ids.map(id => ({ id }))) as SQLiteDatabase["getAllAsync"] };
}
test("single-business access rejects missing, wrong or ambiguous IDs", async () => {
  await assert.doesNotReject(assertActiveBusiness(dbWith(["a"]), "a"));
  await assert.rejects(assertActiveBusiness(dbWith(["a"]), ""), /required/);
  await assert.rejects(assertActiveBusiness(dbWith(["a"]), "b"), /unavailable/);
  await assert.rejects(assertActiveBusiness(dbWith([]), "a"), /unavailable/);
  await assert.rejects(assertActiveBusiness(dbWith(["a", "b"]), "a"), /unavailable/);
});
