import test from "node:test";
import assert from "node:assert/strict";
import type {BusinessDefinition} from "./types";
import {resolveBusinessStartup} from "./startup-resolution";
import {AVAILABLE_TEMPLATE_IDS,type AvailableTemplateId} from "../templates/types";
function business(templateId:AvailableTemplateId,operationalEngine:BusinessDefinition["operationalEngine"]="universal"):BusinessDefinition{
 return {operationalEngine,profile:{id:"b",name:"Business",logoUri:null,address:null,contact:null,templateId,currency:"PHP"},configuration:{templateVersion:1,layoutId:"product-grid",appearance:{mode:"light",preset:"forest"}}};
}
test("startup enters one universal host for all thirteen templates, and setup only with no profile",async()=>{
 assert.equal((await resolveBusinessStartup(async()=>null,async()=>{throw Error("Unexpected upgrade");})).kind,"setup");
 for(const id of AVAILABLE_TEMPLATE_IDS){
  const b=business(id);
  assert.deepEqual(await resolveBusinessStartup(async()=>b,async()=>{throw Error("Unexpected upgrade");}),{kind:"ready",business:b});
 }
});
test("older installation may operate only after verified conversion",async()=>{
 const original=business("agrivet","legacy"),converted=business("agrivet");let current=original;
 const next=await resolveBusinessStartup(async()=>current,async id=>{assert.equal(id,"b");current=converted;});
 assert.deepEqual(next,{kind:"ready",business:converted});
 for(const after of [original,null,{...converted,profile:{...converted.profile,id:"other"}},business("general-retail")] ){
  let calls=0;const result=await resolveBusinessStartup(async()=>++calls===1?original:after,async()=>{});
  assert.equal(result.kind,"recovery");
 }
 const failed=await resolveBusinessStartup(async()=>original,async()=>{throw Error("Snapshot failed");});
 assert.deepEqual(failed,{kind:"recovery",business:original,reason:"Snapshot failed"});
 await assert.rejects(resolveBusinessStartup(async()=>business("general-retail","legacy"),async()=>{}),/Unsupported operational engine/);
});
