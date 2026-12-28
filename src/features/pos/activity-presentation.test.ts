import test from "node:test";
import assert from "node:assert/strict";
import {formatActivityKind,activityDetailFields,activityDetailColumns} from "./activity-presentation";
test("activity labels use consistent title case without changing stored codes",()=>{
 assert.equal(formatActivityKind("STOCK_ADJUST"),"Stock Adjust");
 assert.equal(formatActivityKind("product_create"),"Product Create");
 assert.equal(formatActivityKind("sale"),"Sale");
 assert.equal(formatActivityKind("  price_update "),"Price Update");
 assert.equal(formatActivityKind("All"),"All");
 assert.equal(formatActivityKind(""),"—");
});

test("activity detail display preserves available values and omits duplicate description",()=>{
 const stock=activityDetailFields({old_value:"",balance:"48 pcs",change:"-2 pcs",raw_details:"",details:""});
 assert.deepEqual(stock,{values:[{label:"New Value / Balance",value:"48 pcs"},{label:"Change",value:"-2 pcs"}],details:""});
 const edit=activityDetailFields({old_value:"PHP 15.00",balance:"PHP 20.00",change:"Updated price",raw_details:"Updated price",details:"Before: PHP 15.00 · Updated price"});
 assert.equal(edit.values.length,2);assert.equal(edit.details,"Updated price");
 assert.equal(activityDetailFields({old_value:"0",balance:"",change:"",raw_details:"",details:""}).values[0].value,"0");
});
test("detail columns adapt to space and accessibility font scale",()=>{
 assert.equal(activityDetailColumns(800,1,3),3);
 assert.equal(activityDetailColumns(500,1,3),2);
 assert.equal(activityDetailColumns(800,2,3),2);
 assert.equal(activityDetailColumns(360,1,3),1);
 assert.equal(activityDetailColumns(800,1,1),1);
});
