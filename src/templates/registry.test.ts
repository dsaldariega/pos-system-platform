import {demoRetailCatalog} from "./demo-retail";
import {getCapabilityProfile,assertTemplateEngine,assertAvailableStockUnit} from "./capabilities";
import test from "node:test";
import assert from "node:assert/strict";
import { AGRIVET_TEMPLATE, TEMPLATE_REGISTRY, getOperationalTemplate } from "./registry";
import { validateAgriVetProduct, type NewProduct } from "./agrivet-product";
test("AgriVet and Retail are operational",()=> {
  assert.equal(TEMPLATE_REGISTRY.filter(t=>t.status==="available").length,2);
  assert.deepEqual(getOperationalTemplate("agrivet").saleModes,["KILO","SACK","PESO"]);
  assert.equal(getOperationalTemplate("general-retail").capabilities.weightInventory,false);
  assert.equal(AGRIVET_TEMPLATE.defaultCategories.length,3);
});
const product:NewProduct={sku:"P1",name:"Feed",category:"Custom feed",subcategory:"",price_per_kg:40,sack_kg:20,sack_price:750,stock_qty:0,low_stock_threshold:5,allow_peso_sale:1,image_uri:null,batch_number:null,expiry_date:null};
test("custom category and zero stock are valid; invalid prices and dates are rejected",()=>{
  assert.doesNotThrow(()=>validateAgriVetProduct(product));
  assert.throws(()=>validateAgriVetProduct({...product,stock_qty:-1}));
  assert.throws(()=>validateAgriVetProduct({...product,sack_kg:0}));
  assert.throws(()=>validateAgriVetProduct({...product,expiry_date:"2026-02-30"}));
  assert.throws(()=>validateAgriVetProduct({...product,category:"All"}));
});

test("operational capabilities are distinct from planned capabilities",()=>{
 const retail=getOperationalTemplate("general-retail");
 assert.deepEqual(retail.capabilities.sellingModes,["PIECE","PACK"]);
 assert.equal(retail.capabilities.barcode,false);
 assert.equal(retail.plannedCapabilities.barcode,true);
 assert.equal(retail.engine,"universal");
 assert.deepEqual(getCapabilityProfile("milk-tea-coffee").available.sellingModes,[]);
 assert.throws(()=>getOperationalTemplate("milk-tea-coffee"));
 assert.throws(()=>assertTemplateEngine("general-retail","legacy"));
 assert.doesNotThrow(()=>assertTemplateEngine("agrivet","legacy"));
 assert.throws(()=>assertAvailableStockUnit("general-retail","gram"));
});

test("General Template is the first available choice; food service remains planned",()=>{assert.equal(TEMPLATE_REGISTRY[0].id,"general-retail");assert.equal(TEMPLATE_REGISTRY[0].name,"General Template");assert.equal(TEMPLATE_REGISTRY[1].id,"agrivet");assert.equal(TEMPLATE_REGISTRY[2].id,"milk-tea-coffee");const rows=demoRetailCatalog();assert.equal(rows.length,80);assert.equal(new Set(rows.map(p=>p.sku)).size,80);assert.ok(rows.every(p=>p.stockPieces>0&&p.unitPriceCentavos>0));});
