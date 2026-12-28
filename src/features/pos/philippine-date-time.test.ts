import test from "node:test";
import assert from "node:assert/strict";
import {formatPhilippineDateTime} from "./report-period";
test("Philippine display handles SQLite UTC and explicit ISO offsets without device timezone dependence",()=>{
 assert.equal(formatPhilippineDateTime("2026-12-15 02:40:00"),"Dec 15, 2026 10:40 AM");
 assert.equal(formatPhilippineDateTime("2026-12-15T02:40:00.123Z"),"Dec 15, 2026 10:40 AM");
 assert.equal(formatPhilippineDateTime("2026-12-15T10:40:00+08:00"),"Dec 15, 2026 10:40 AM");
 assert.equal(formatPhilippineDateTime("2026-12-31 16:00:00"),"Jan 1, 2027 12:00 AM");
 assert.equal(formatPhilippineDateTime("2026-12-15 04:00:00"),"Dec 15, 2026 12:00 PM");
 assert.equal(formatPhilippineDateTime("2026-12-15"),"Dec 15, 2026");
 assert.equal(formatPhilippineDateTime("invalid"),"—");
 assert.equal(formatPhilippineDateTime(null),"—");
});
