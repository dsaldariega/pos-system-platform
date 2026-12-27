import test from "node:test";
import assert from "node:assert/strict";
import {demoSpecializedCatalog,SPECIALIZED_TEMPLATE_IDS} from "./demo-specialized";
import {resolveBusinessCapabilities} from "./business-features";
import {assertCatalogCapabilities} from "./catalog-capabilities";
test("specialized presets expose only implemented defaults and valid catalog drafts",()=>{
 for(const id of SPECIALIZED_TEMPLATE_IDS){const c=resolveBusinessCapabilities(id);const items=demoSpecializedCatalog(id);assert.equal(items.length,80);for(const p of items)assert.doesNotThrow(()=>assertCatalogCapabilities(c,p));}
 assert.ok(resolveBusinessCapabilities("bakery-pastry").recipeInventory);
 assert.ok(resolveBusinessCapabilities("fashion-apparel").variants);
 assert.ok(resolveBusinessCapabilities("electronics-accessories").serials);
 assert.ok(resolveBusinessCapabilities("water-refilling").deposits);
 assert.ok(resolveBusinessCapabilities("salon-barbershop").services);
});
