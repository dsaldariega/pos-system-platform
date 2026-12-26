import {buildVariantCombinations,buildVariantSkuDrafts} from "./variant-drafts";
import {assertCatalogCapabilities,assertCheckoutCapability} from "./catalog-capabilities";
import {expiryStatus} from "../features/inventory/expiry-status";
import {demoMenuCatalog} from "./demo-menu";
import {assertPieceTemplateOptions,buildRetailOptions} from "./retail-options";
import {demoRetailCatalog} from "./demo-retail";
import {getCapabilityProfile,assertTemplateEngine,assertAvailableStockUnit} from "./capabilities";
import test from "node:test";
import assert from "node:assert/strict";
import { AGRIVET_TEMPLATE, TEMPLATE_REGISTRY, getOperationalTemplate } from "./registry";
import { validateAgriVetProduct, type NewProduct } from "./agrivet-product";
test("AgriVet and Retail are operational",()=> {
  assert.equal(TEMPLATE_REGISTRY.filter(t=>t.status==="available").length,4);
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
 assert.deepEqual(retail.capabilities.sellingModes,["PIECE","PACK","METER","LITER"]);
 assert.equal(retail.capabilities.barcode,false);
 assert.equal(retail.plannedCapabilities.barcode,true);
 assert.equal(retail.engine,"universal");
 assert.deepEqual(getCapabilityProfile("milk-tea-coffee").available.sellingModes,["PIECE"]);
 assert.equal(getOperationalTemplate("milk-tea-coffee").engine,"universal");
 assert.equal(getOperationalTemplate("milk-tea-coffee").capabilities.recipeInventory,false);
 assert.throws(()=>assertTemplateEngine("general-retail","legacy"));
 assert.doesNotThrow(()=>assertTemplateEngine("agrivet","legacy")); // v1.0.0 migration compatibility
 assert.doesNotThrow(()=>assertTemplateEngine("agrivet","universal"));
 assert.ok(TEMPLATE_REGISTRY.every(t=>getOperationalTemplate(t.id).engine==="universal"));
 assert.throws(()=>assertAvailableStockUnit("general-retail","gram"));
});

test("General Template is the first available choice; food service starts with item selling",()=>{assert.equal(TEMPLATE_REGISTRY[0].id,"general-retail");assert.equal(TEMPLATE_REGISTRY[0].name,"General Template");assert.equal(TEMPLATE_REGISTRY[1].id,"agrivet");assert.equal(TEMPLATE_REGISTRY[2].id,"milk-tea-coffee");const rows=demoRetailCatalog();assert.equal(rows.length,80);assert.equal(new Set(rows.map(p=>p.sku)).size,80);assert.ok(rows.every(p=>p.stockPieces>0&&p.unitPriceCentavos>0));});

test("menu templates have distinct valid catalogs and no false modifier or recipe capability",()=>{for(const id of ["milk-tea-coffee","restaurant-quick-service"] as const){const rows=demoMenuCatalog(id);assert.equal(rows.length,80);assert.equal(new Set(rows.map(p=>p.sku)).size,80);assert.ok(rows.every(p=>p.stockPieces>0&&p.unitPriceCentavos>0));assert.equal(getOperationalTemplate(id).capabilities.modifiers,false);assert.doesNotThrow(()=>assertPieceTemplateOptions(id,buildRetailOptions(10000,[])));assert.throws(()=>assertPieceTemplateOptions(id,buildRetailOptions(10000,[{id:"pack",label:"Pack",pieces:2,priceCentavos:15000}])));}});

test("catalog policy permits only implemented capabilities",()=>{
 const draft={stockUnit:"piece" as const,options:buildRetailOptions(1500,[]),allowValueSale:false,batchNumber:"B1",expiryDate:"2027-01-25"};
 assert.doesNotThrow(()=>assertCatalogCapabilities("general-retail",draft));
 assert.throws(()=>assertCatalogCapabilities("milk-tea-coffee",draft),/Batch and expiry/);
 assert.throws(()=>assertCatalogCapabilities("general-retail",{...draft,expiryDate:"2027-02-30"}),/Expiry/);
 const pack=buildRetailOptions(1500,[{id:"box",label:"Box",pieces:6,priceCentavos:8000}])[1];
 assert.doesNotThrow(()=>assertCheckoutCapability("general-retail",pack,"quantity"));
 assert.throws(()=>assertCheckoutCapability("restaurant-quick-service",pack,"quantity"),/unavailable/);
 assert.throws(()=>assertCheckoutCapability("general-retail",pack,"value"),/unavailable/);
});
test("expiry warnings use local calendar date boundaries",()=>{
 assert.equal(expiryStatus("2026-12-25","2026-12-26"),"expired");
 assert.equal(expiryStatus("2026-12-26","2026-12-26"),"due-today");
 assert.equal(expiryStatus("2027-01-25","2026-12-26"),"expiring-soon");
 assert.equal(expiryStatus("2027-01-26","2026-12-26"),"current");
 assert.equal(expiryStatus("2027-02-30","2026-12-26"),"unknown");
});

test("variant combinations create independent SKU prices and stock drafts",()=>{
 const combos=buildVariantCombinations([{name:"Size",values:["S","M"]},{name:"Color",values:["Black","White"]}]);
 assert.equal(combos.length,4);
 const inputs=Object.fromEntries(combos.map((v,i)=>[v.key,{sku:"TEE-"+i,priceCentavos:10000+i*100,openingStock:i+1,lowStock:1}]));
 const drafts=buildVariantSkuDrafts({name:"Shirt",category:"Apparel"},combos,inputs);
 assert.equal(new Set(drafts.map(v=>v.sku)).size,4);
 assert.deepEqual(drafts.map(v=>v.openingStock),[1,2,3,4]);
 assert.equal(drafts[3].options[0].priceCentavos,10300);
 assert.throws(()=>buildVariantCombinations([{name:"Size",values:["S","s"]}]));
 assert.throws(()=>buildVariantCombinations([{name:"Size",values:["S","M"]},{name:"Color",values:["Black","White"]}],3));
 assert.throws(()=>buildVariantSkuDrafts({name:"Shirt",category:"Apparel"},combos,{}));
});
