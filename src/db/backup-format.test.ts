import test from "node:test";
import assert from "node:assert/strict";
import {validateBackup,type Backup} from "./backup-format";
function fixture():Backup{return {format:"unipos-backup",version:1,schemaVersion:2,createdAt:"2026-12-22T00:00:00Z",images:{},tables:{business_profiles:[{id:"a",name:"Store",logo_uri:null,address:null,contact:null,template_id:"agrivet",currency:"PHP",created_at:"2026-12-22"}],business_settings:[{business_id:"a",template_version:1,layout_id:"product-grid",appearance_json:'{"mode":"light","preset":"forest"}'}],business_categories:[],products:[],sales:[],sale_items:[],audit_logs:[]}};}
test("empty business backup is valid",()=>assert.doesNotThrow(()=>validateBackup(fixture())));
test("reject foreign business rows",()=>{const b=fixture();b.tables.business_categories.push({id:1,business_id:"b",name:"Feed"});assert.throws(()=>validateBackup(b),/ownership/);});
test("reject duplicate IDs and unsupported settings",()=>{const b=fixture();b.tables.business_categories.push({id:1,business_id:"a",name:"Feed"},{id:1,business_id:"a",name:"Other"});assert.throws(()=>validateBackup(b),/duplicate/);const c=fixture();c.tables.business_settings[0].layout_id="unknown";assert.throws(()=>validateBackup(c),/settings/);});
test("reject missing image payload",()=>{const b=fixture();b.tables.business_profiles[0].logo_uri="file:///logo.jpg";assert.throws(()=>validateBackup(b),/image/);});
