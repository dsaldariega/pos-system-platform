import {planProduction,quoteModifiers} from "./preparation";
import {measuredOption,formatStock} from "./selling";
import {toBaseMeasurement,quoteMeasuredQuantity} from "./measurement";
import {allocateStockLots} from "./batch-allocation";
import {quoteAgriVetOption,quoteOperationalOption} from "./agrivet-selling";
import {calculateSale} from "../utils/sales";
import test from "node:test";
import assert from "node:assert/strict";
import {quoteSellingOption,quoteStockByValue,sumCentavos,changeCentavos,type SellingOption} from "./selling";
import {applyStockMovement,type StockMovement} from "./stock-movement";
import {TEMPLATE_CAPABILITIES} from "../templates/capabilities";
const kilo:SellingOption={id:"kilo",label:"Kilo",stockUnit:"gram",stockPerOption:1000,priceCentavos:12500,quantityScale:1000};
const pack:SellingOption={id:"pack",label:"Pack",stockUnit:"piece",stockPerOption:6,priceCentavos:8000,quantityScale:1};
test("shared quotes handle fractional kilos and independent pack prices",()=>{assert.equal(quoteSellingOption(kilo,250).stockUnits,250);assert.equal(quoteSellingOption(kilo,250).lineTotalCentavos,3125);assert.equal(quoteSellingOption(pack,2).stockUnits,12);assert.equal(quoteSellingOption(pack,2).lineTotalCentavos,16000);assert.throws(()=>quoteSellingOption(pack,1.5));});
test("value selling preserves exact entered centavos and rounds grams",()=>{const quote=quoteStockByValue(kilo,10000);assert.equal(quote.stockUnits,800);assert.equal(quote.lineTotalCentavos,10000);assert.throws(()=>quoteStockByValue(pack,100));});
test("safe money arithmetic rejects overflow and insufficient tender",()=>{assert.equal(sumCentavos([1995,2005]),4000);assert.equal(changeCentavos(4000,5000),1000);assert.throws(()=>sumCentavos([Number.MAX_SAFE_INTEGER,1]));assert.throws(()=>changeCentavos(4000,3999));});
test("movement validation prevents negative balances and incorrect signs",()=>{const sale:StockMovement={businessId:"b",productId:1,unit:"piece",kind:"sale",delta:-3,reference:"INV-1"};assert.equal(applyStockMovement(10,sale),7);assert.throws(()=>applyStockMovement(2,sale));assert.throws(()=>applyStockMovement(10,{...sale,delta:3}));});
test("capability definitions keep piece and weight domains explicit",()=>{assert.deepEqual(TEMPLATE_CAPABILITIES.agrivet.stockUnits,["gram"]);assert.deepEqual(TEMPLATE_CAPABILITIES["general-retail"].stockUnits,["piece","millimeter","milliliter"]);});

test("AgriVet compatibility preserves legacy rounding at half-cent boundaries",()=>{
 const o={...kilo,priceCentavos:1005};const legacy=calculateSale(0.5,"KILO",10.05);
 assert.equal(quoteAgriVetOption(o,500,"quantity").lineTotalCentavos,Math.round(legacy.lineTotal*100));
 assert.equal(quoteSellingOption(o,500).lineTotalCentavos,503);
 assert.equal(quoteOperationalOption(pack,2,"quantity",false).lineTotalCentavos,16000);
});
test("AgriVet quote parity across representative kilo, sack and peso inputs",()=>{
 for(const price of [1,101,1005,1995,12500,13000,99999])for(const size of [1001,12500,25000,50000])for(const units of [1,5,125,250,333,500,999,1000,2500,10000]){
 for(const mode of ["KILO","SACK","PESO"] as const){
 const option={...kilo,id:mode==="SACK"?"sack":"kilo",stockPerOption:mode==="SACK"?size:1000,priceCentavos:price};
 const input=units/(mode==="PESO"?100:1000);
 let legacy:ReturnType<typeof calculateSale>;
 try{legacy=calculateSale(input,mode,price/100,size/1000,price/100);}catch{assert.throws(()=>quoteAgriVetOption(option,units,mode==="PESO"?"value":"quantity"));continue;}
 const q=quoteAgriVetOption(option,units,mode==="PESO"?"value":"quantity");
 assert.equal(q.stockUnits,Math.round(legacy.quantityKg*1000));assert.equal(q.lineTotalCentavos,Math.round(legacy.lineTotal*100));
 }
 }
});
test("AgriVet rejects unsupported stock scales and invalid peso options",()=>{
 assert.throws(()=>quoteAgriVetOption({...kilo,quantityScale:100},100,"quantity"));
 assert.throws(()=>quoteAgriVetOption({...kilo,id:"sack"},100,"value"));
 assert.throws(()=>quoteAgriVetOption(kilo,1.5,"quantity"));
});

test("measurement dimensions retain exact integer base units and independent prices",()=>{
 assert.deepEqual(toBaseMeasurement("meter",1250),{unit:"millimeter",quantity:1250});
 assert.deepEqual(toBaseMeasurement("liter",750),{unit:"milliliter",quantity:750});
 assert.deepEqual(toBaseMeasurement("kilogram",250),{unit:"gram",quantity:250});
 assert.deepEqual(toBaseMeasurement("piece",12),{unit:"piece",quantity:12});
 assert.deepEqual(quoteMeasuredQuantity("meter",1250,8000),{stock:{unit:"millimeter",quantity:1250},totalCentavos:10000});
 assert.throws(()=>toBaseMeasurement("piece",1.5));
 assert.throws(()=>quoteMeasuredQuantity("liter",1,1));
});
test("FEFO allocation excludes expired lots and preserves input balances",()=>{
 const lots=[{id:"late",quantity:10,expiryDate:"2027-03-01",receivedAt:"2026-12-01"},{id:"expired",quantity:100,expiryDate:"2026-12-25",receivedAt:"2026-12-01"},{id:"early",quantity:4,expiryDate:"2027-01-01",receivedAt:"2026-12-10"},{id:"unknown",quantity:10,expiryDate:null,receivedAt:"2026-12-01"}];
 assert.deepEqual(allocateStockLots(lots,7,"2026-12-26"),[{lotId:"early",quantity:4},{lotId:"late",quantity:3}]);
 assert.equal(lots[2].quantity,4);
 assert.throws(()=>allocateStockLots(lots,15,"2026-12-26",{requireExpiry:true}),/Insufficient/);
 assert.throws(()=>allocateStockLots([...lots,lots[0]],1,"2026-12-26"),/duplicate/);
});
test("lot date policy explicitly handles expiry today",()=>{
 const lot={id:"today",quantity:5,expiryDate:"2026-12-26",receivedAt:"2026-12-01"};
 assert.deepEqual(allocateStockLots([lot],1,"2026-12-26"),[{lotId:"today",quantity:1}]);
 assert.throws(()=>allocateStockLots([lot],1,"2026-12-26",{excludeDueToday:true}),/Insufficient/);
});

test("canonical measured selling uses exact millimeters and milliliters",()=>{
 const meter=measuredOption("millimeter",8000),liter=measuredOption("milliliter",1200);
 assert.equal(quoteSellingOption(meter,1250).stockUnits,1250);assert.equal(quoteSellingOption(meter,1250).lineTotalCentavos,10000);
 assert.equal(quoteSellingOption(liter,750).stockUnits,750);assert.equal(quoteSellingOption(liter,750).lineTotalCentavos,900);
 assert.equal(formatStock(1250,"millimeter"),"1.25 m");assert.equal(formatStock(750,"milliliter"),"0.75 L");
 assert.throws(()=>quoteSellingOption({...meter,stockPerOption:1},1));
});

test("recipe scaling and modifier selection preserve integer quantities and price",()=>{
 assert.deepEqual(planProduction(1,{ingredients:[{productId:2,quantity:250}]},3).ingredients,[{productId:2,quantity:750}]);
 assert.throws(()=>planProduction(1,{ingredients:[{productId:1,quantity:1}]},3));
 const groups=[{id:"sugar",label:"Sugar",min:1,max:1,choices:[{id:"none",label:"No sugar",priceCentavos:0}]},{id:"topping",label:"Toppings",min:0,max:2,choices:[{id:"pearls",label:"Pearls",priceCentavos:1500,ingredients:[{productId:2,quantity:20}]},{id:"jelly",label:"Jelly",priceCentavos:1000}]}];
 const result=quoteModifiers(groups,[{groupId:"sugar",choiceIds:["none"]},{groupId:"topping",choiceIds:["pearls","jelly"]}],1,2);
 assert.equal(result.extraCentavos,5000);assert.deepEqual(result.ingredients,[{productId:2,quantity:40}]);
 assert.throws(()=>quoteModifiers(groups,[],1,1),/Choose/);
 assert.throws(()=>quoteModifiers(groups,[{groupId:"sugar",choiceIds:["none","none"]}],1,1));
});
