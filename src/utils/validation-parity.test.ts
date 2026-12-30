import test from "node:test";
import assert from "node:assert/strict";
import {AVAILABLE_TEMPLATE_IDS} from "../templates/types";
import {FEATURE_IDS,resolveBusinessCapabilities} from "../templates/business-features";
import {assertCatalogCapabilities,assertCheckoutCapability} from "../templates/catalog-capabilities";
import {buildAgriVetOptions} from "../templates/agrivet-options";
import {buildRetailOptions} from "../templates/retail-options";
import {stockScale,measuredOption} from "../domain/selling";
import {validateCatalogDraft,type CatalogDraft} from "../db/canonical-inventory";
import {parseRequiredNumericInput,parseNumericInput,numberRule,validateField} from "./input-validation";
import {parseScaledInput} from "../features/pos/quantity-input";
import {parseStockCount} from "../db/stocktaking";
import {parseRetailCatalog,parseRetailUpdate} from "../templates/retail-csv";
import {RETAIL_CSV_HEADERS,parseRetailPrice} from "../templates/retail-product";
import {CATALOG_CSV_TEMPLATE,parseCatalogCsv} from "../templates/catalog-csv";
import {parseCanonicalAgriVetCsv} from "../templates/canonical-agrivet-csv";
import {parseBarcodeText,parseSerialText} from "../features/inventory/identifier-input";
import {settlementTender} from "../db/checkout-settlement";

test("all 13 presets and the full configurable capability set share numeric and catalog contracts",()=>{
 assert.equal(AVAILABLE_TEMPLATE_IDS.length,13);
 for(const template of AVAILABLE_TEMPLATE_IDS){
  for(const selection of [undefined,FEATURE_IDS]){
   const caps=resolveBusinessCapabilities(template,selection);
   for(const unit of caps.stockUnits){
    const scale=stockScale(unit),raw=unit==="piece"?"4":"1.234";
    const openingStock=parseRequiredNumericInput(raw,numberRule("Opening stock",scale,{allowZero:true}));
    assert.equal(openingStock,unit==="piece"?4:1234);
    assert.equal(parseStockCount(raw,scale),openingStock);
    assert.ok(validateField("1e3",numberRule("Opening stock",scale,{allowZero:true})));
    assert.ok(validateField(unit==="piece"?"1.5":"1.2345",numberRule("Opening stock",scale,{allowZero:true})));
    const price=parseRequiredNumericInput("12.50",{scale:100});
    const ingredientOnly=unit==="gram"&&!caps.sellingModes.includes("KILO")||unit==="milliliter"&&!caps.sellingModes.includes("LITER");
    const options=ingredientOnly?[]:unit==="piece"?buildRetailOptions(price,[]):unit==="gram"?buildAgriVetOptions(price,0,0,false):[measuredOption(unit,price)];
    const draft:CatalogDraft={sku:"000123",name:"Café Niño",category:"Items",subcategory:"",imageUri:null,stockUnit:unit,openingStock,lowStock:0,allowValueSale:false,ingredientOnly,options};
    assert.doesNotThrow(()=>validateCatalogDraft(draft),template);
    assert.doesNotThrow(()=>assertCatalogCapabilities(caps,draft),template);
    assert.throws(()=>validateCatalogDraft({...draft,openingStock:1.5}));
    for(const option of options){
     assert.equal(parseScaledInput("1",option.quantityScale),option.quantityScale);
     assert.doesNotThrow(()=>assertCheckoutCapability(caps,option,"quantity"));
    }
   }
   if(caps.services){const service:CatalogDraft={sku:"S-001",name:"Service",category:"Services",subcategory:"",imageUri:null,stockUnit:"piece",openingStock:0,lowStock:0,allowValueSale:false,service:true,options:buildRetailOptions(100,[])};assert.doesNotThrow(()=>validateCatalogDraft(service));assert.doesNotThrow(()=>assertCatalogCapabilities(caps,service));assert.throws(()=>validateCatalogDraft({...service,openingStock:1}));}
  }
 }
});
test("retail CSV keeps zero, explicit stock and leading zeros; manual and CSV money agree",()=>{
 const header=RETAIL_CSV_HEADERS.join(",")+"\n";
 const csv=(price:string,stock:string)=>header+"00001,Café,Food,,"+price+","+stock+",0";
 const [p]=parseRetailCatalog(csv("12.30","0"));
 assert.equal(p.sku,"00001");assert.equal(p.stockPieces,0);assert.equal(p.unitPriceCentavos,parseRequiredNumericInput("12.30",{scale:100}));
 assert.equal(parseRetailPrice("0.00"),0);
 assert.equal(parseRetailCatalog(csv("12.30",""))[0].stockPieces,0);
 assert.throws(()=>parseRetailUpdate(csv("12.30","")));
 for(const value of ["1e3","12abc","1.234","-1","90071992547409.92"])assert.throws(()=>parseRetailCatalog(csv(value,"1")));
 for(const value of ["1e3","1.0","-1","9007199254740992"])assert.throws(()=>parseRetailCatalog(csv("1",value)));
});
test("canonical AgriVet CSV checks raw precision while legacy CSV retains supported historical decimals",()=>{
 const csv=(price:string,stock:string)=>CATALOG_CSV_TEMPLATE+"0002,Feed,Feeds,,"+price+",50,1000,"+stock+",0,1,,";
 const [draft]=parseCanonicalAgriVetCsv(csv("12.34","1.234"),"add");
 assert.equal(draft.openingStock,1234);assert.equal(draft.options[0].priceCentavos,1234);
 assert.equal(parseCatalogCsv(csv("12.345","1.2345"))[0].stock_qty,1.2345);
 assert.throws(()=>parseCanonicalAgriVetCsv(csv("12.345","1.234"),"add"));
 assert.throws(()=>parseCanonicalAgriVetCsv(csv("12.34","1.2345"),"add"));
 assert.throws(()=>parseCanonicalAgriVetCsv(csv("1e2","1"),"add"));
});
test("identifier list feedback uses existing domain normalization",()=>{
 assert.deepEqual(parseBarcodeText("00001, ABC\n123"),["00001","ABC","123"]);
 assert.throws(()=>parseBarcodeText("ABC,abc"));
 assert.throws(()=>parseBarcodeText("12 34"));
 assert.deepEqual(parseSerialText("00001;abc\nXYZ",{expected:3}),["00001","ABC","XYZ"]);
 assert.deepEqual(parseSerialText("",{expected:0}),[]);
 assert.throws(()=>parseSerialText("",{required:true}));
 assert.throws(()=>parseSerialText("a,A"));
 assert.throws(()=>parseSerialText("a",{expected:2}));
});
test("unknown purchase cost, explicit zero count, and cash settlement remain different policies",()=>{
 assert.equal(parseNumericInput("",{scale:100,required:false,allowZero:true}),null);
 assert.equal(parseNumericInput("0",{scale:100,required:false,allowZero:true}),0);
 assert.throws(()=>parseStockCount("",1));assert.equal(parseStockCount("0",1),0);
 assert.equal(settlementTender(100,parseRequiredNumericInput("1.00",{scale:100,allowZero:true}),undefined).change,0);
 assert.throws(()=>settlementTender(100,0,undefined));
 const exchange={kind:"exchange" as const,expectedRefundCentavos:100,refund:{saleId:1,reason:"Return",lines:[{lineNo:1,restock:false}]}};
 assert.equal(settlementTender(100,0,exchange).due,0);
 assert.throws(()=>settlementTender(100,1,exchange));
});
