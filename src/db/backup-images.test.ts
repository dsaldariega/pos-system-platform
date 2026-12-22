import test from "node:test";
import assert from "node:assert/strict";
import {collectBackupImages} from "./backup-images";
import type {Backup} from "./backup-format";
test("unreadable images are omitted while readable images and record fields are retained",async()=>{
 const tables={business_profiles:[{name:"Store",logo_uri:"bad"}],products:[{id:1,name:"Feed",image_uri:"good",stock_qty:12},{id:2,name:"Other",image_uri:"bad",stock_qty:20}],business_settings:[],business_categories:[],sales:[],sale_items:[],audit_logs:[]} as Backup["tables"];
 const {images,omitted}=await collectBackupImages(tables,async uri=>{if(uri==="bad")throw Error("Unreadable");return "YWJj";});
 assert.equal(images.good,"YWJj");assert.equal(omitted.length,2);assert.equal(tables.business_profiles[0].logo_uri,null);assert.equal(tables.products[0].image_uri,"good");assert.equal(tables.products[1].image_uri,null);assert.equal(tables.products[1].stock_qty,20);
});
