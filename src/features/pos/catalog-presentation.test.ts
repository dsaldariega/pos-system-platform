import {catalogThumbnailKind} from "./catalog-thumbnail";
import {createRemovalUndo,restoreRemoval} from "./cart-removal-undo";
import {catalogColumnCount,TOUCH_TARGET} from "../../theme/ui-metrics";
import {tablePage,DEFAULT_TABLE_PAGE_SIZE} from "../../components/table-pagination";
import {salesPercentage,stockHealth} from "./dashboard-metrics";
import {stepCanonicalLine,canIncreaseCanonicalLine} from "./canonical-cart";
import {validPeriod,inReportPeriod,localDateKey} from "./report-period";
import test from "node:test";
import assert from "node:assert/strict";
import {presentCanonicalProduct} from "./catalog-presentation";
import {appendCanonicalLine,canonicalTotal,checkoutLines,directSellingOption,addCanonicalPieces,setCanonicalPieceQuantity} from "./canonical-cart";
import type {OperationalProduct} from "../../db/operational-catalog";
const product:OperationalProduct={id:1,sku:"A",name:"Water",category:"Beverages",subcategory:"",imageUri:null,stockUnit:"piece",stockQuantity:10,lowStockQuantity:2,quantityScale:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1},{id:"pack",label:"Pack",stockUnit:"piece",stockPerOption:6,priceCentavos:8000,quantityScale:1}]};
test("catalog displays pieces without weight labels",()=>{const p=presentCanonicalProduct(product);assert.equal(p.stockLabel,"10 pcs");assert.equal(p.priceLabel,"₱15.00");assert.equal(p.priceUnit,"/piece");assert.equal(p.secondaryPriceLabel,"₱80.00 / Pack");});
test("canonical cart reserves stock across independent selling options",()=>{const a=appendCanonicalLine([],product,"pack",1);const b=appendCanonicalLine(a,product,"piece",4);assert.equal(canonicalTotal(b),14000);assert.throws(()=>appendCanonicalLine(b,product,"piece",1),/Insufficient/);assert.equal(checkoutLines(b)[0].inputUnits,1);assert.throws(()=>appendCanonicalLine([],product,"piece",1.5));});

test("simple piece products use direct add; pack choices retain dialog",()=>{const simple={...product,options:[product.options[0]]};assert.equal(directSellingOption(simple)?.id,"piece");assert.equal(directSellingOption(product),undefined);assert.equal(directSellingOption({...simple,allowValueSale:true}),undefined);});
test("whole-piece quantities merge exactly and reserve stock across options",()=>{let cart=addCanonicalPieces([],product,"piece",1);cart=addCanonicalPieces(cart,product,"piece",2);assert.equal(cart.length,1);assert.equal(cart[0].quote.inputUnits,3);cart=addCanonicalPieces(cart,product,"pack",1);assert.equal(canonicalTotal(cart),12500);assert.throws(()=>setCanonicalPieceQuantity(cart,0,5,product),/Insufficient/);cart=setCanonicalPieceQuantity(cart,0,4,product);assert.equal(canonicalTotal(cart),14000);assert.equal(setCanonicalPieceQuantity(cart,0,0,product).length,1);assert.throws(()=>setCanonicalPieceQuantity(cart,0,2,{...product,options:product.options.map(o=>({...o,priceCentavos:o.priceCentavos+1}))}),/changed/);});

test("date filters are inclusive and reject impossible or reversed dates",()=>{assert.equal(validPeriod("2026-02-30",""),false);assert.equal(validPeriod("2026-12-24","2026-12-23"),false);const d=localDateKey(new Date("2026-12-24T12:00:00Z"));assert.equal(inReportPeriod("2026-12-24 12:00:00",d,d),true);});

test("order step controls use piece, kilo, sack and peso steps with shared stock limits",()=>{
 const feed:OperationalProduct={...product,id:2,stockUnit:"gram",stockQuantity:30000,lowStockQuantity:1000,quantityScale:1000,allowValueSale:true,options:[{id:"kilo",label:"Kilo",stockUnit:"gram",stockPerOption:1000,priceCentavos:10000,quantityScale:1000},{id:"sack",label:"Sack",stockUnit:"gram",stockPerOption:25000,priceCentavos:200000,quantityScale:1000}]};
 let c=appendCanonicalLine([],feed,"kilo",1000);c=stepCanonicalLine(c,0,1,feed);assert.equal(c[0].quote.stockUnits,1250);assert.equal(canonicalTotal(c),12500);
 c=appendCanonicalLine(c,feed,"sack",1000);assert.equal(canIncreaseCanonicalLine(c,1),false);
 c=appendCanonicalLine(c,feed,"kilo",10000,"value");c=stepCanonicalLine(c,2,1,feed);assert.equal(c[2].quote.inputUnits,11000);assert.equal(c[2].quote.stockUnits,1100);
 assert.equal(stepCanonicalLine(c,1,-1,feed).length,2);
 const p=addCanonicalPieces([],product,"piece",1);assert.equal(stepCanonicalLine(p,0,1,product)[0].quote.inputUnits,2);assert.equal(stepCanonicalLine(p,0,-1,product).length,0);
});

test("shared dashboard compares sales consistently in pesos or centavos",()=>{assert.equal(salesPercentage(125,100),25);assert.equal(salesPercentage(12500,10000),25);assert.equal(salesPercentage(75,100),-25);assert.equal(salesPercentage(0,100),-100);assert.equal(salesPercentage(100,100),0);assert.equal(salesPercentage(100,0),null);assert.equal(salesPercentage(0,0),null);assert.equal(salesPercentage(NaN,100),null);assert.equal(stockHealth(1,2,10),"restock");assert.equal(stockHealth(4,2,10),"critical");assert.equal(stockHealth(0,0,0),"healthy");});

test("shared table pagination bounds rendering for large datasets",()=>{assert.equal(DEFAULT_TABLE_PAGE_SIZE,20);assert.deepEqual(tablePage(7001,20,0),{page:0,pageCount:351,offset:0,end:20,first:1});assert.deepEqual(tablePage(7001,20,999),{page:350,pageCount:351,offset:7000,end:7001,first:7001});assert.deepEqual(tablePage(0,30,10),{page:0,pageCount:1,offset:0,end:0,first:0});assert.equal(tablePage(15,10,-1).end,10);assert.equal(tablePage(7000,30,2).offset,60);});

test("catalog columns use available space and preserve readable tile widths",()=>{assert.equal(TOUCH_TARGET,48);assert.equal(catalogColumnCount(150),1);assert.equal(catalogColumnCount(335),1);assert.equal(catalogColumnCount(432),1);assert.equal(catalogColumnCount(495),1);assert.equal(catalogColumnCount(496),2);assert.equal(catalogColumnCount(515),2);assert.equal(catalogColumnCount(652),2);assert.equal(catalogColumnCount(748),3);assert.equal(catalogColumnCount(748,5,10),2);assert.equal(catalogColumnCount(1200),4);assert.equal(catalogColumnCount(1252),5);});

test("undo preserves canonical quote and never overwrites a later edit",()=>{
 const before=addCanonicalPieces([],product,"piece",1);
 const after=stepCanonicalLine(before,0,-1,product);
 const undo=createRemovalUndo(before,after,product.name);
 assert.strictEqual(restoreRemoval(undo,after),before);
 assert.equal(canonicalTotal(restoreRemoval(undo,after)!),1500);
 assert.equal(restoreRemoval(undo,addCanonicalPieces(after,product,"piece",2)),null);
});

test("sample thumbnails cover all template categories without changing stored photo references",()=>{for(const category of ["Cat Food","Dog Food","Chicken Feeds","Pig Feeds","Fish Feeds","Bird Feeds","Farm Supplies","Specialty Feeds","Grocery","Beverages","Household","Personal Care","Milk Tea","Coffee","Fruit Tea","Non-coffee","Snacks","Meals","Sides","Drinks","Desserts"]){assert.notEqual(catalogThumbnailKind(category,true),"placeholder",category);assert.equal(catalogThumbnailKind(category,false),"placeholder");}assert.equal(catalogThumbnailKind("Unknown",true),"placeholder");assert.equal(presentCanonicalProduct({...product,imageUri:"file:///photo.jpg"}).imageUri,"file:///photo.jpg");});
