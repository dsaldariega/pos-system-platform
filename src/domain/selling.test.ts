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
test("capability definitions keep piece and weight domains explicit",()=>{assert.deepEqual(TEMPLATE_CAPABILITIES.agrivet.stockUnits,["gram"]);assert.deepEqual(TEMPLATE_CAPABILITIES["general-retail"].stockUnits,["piece"]);});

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
