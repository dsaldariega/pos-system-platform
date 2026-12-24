import {buildRetailOptions} from "./retail-options";
import {quoteSellingOption} from "../domain/selling";
import test from "node:test";
import assert from "node:assert/strict";
import {parseRetailPrice,validateRetailProduct} from "./retail-product";
import {parseRetailCatalog,parseRetailUpdate} from "./retail-csv";
import {calculatePieceSale,addRetailPieces,setRetailQuantity,retailTotal,retailChange} from "../features/pos/retail-cart";
const product={id:1,sku:"R001",name:"Soap",category:"Personal Care",subcategory:"",unitPriceCentavos:1995,stockPieces:10,lowStockPieces:2,imageUri:null};
test("retail prices use exact centavos",()=>{assert.equal(parseRetailPrice("19.95"),1995);assert.equal(parseRetailPrice("0.1"),10);assert.throws(()=>parseRetailPrice("1.005"));assert.throws(()=>parseRetailPrice("-1"));});
test("piece selling rejects fractional quantity and invalid stock",()=>{assert.equal(calculatePieceSale(3,1995).lineTotalCentavos,5985);assert.throws(()=>calculatePieceSale(1.5,1995));assert.throws(()=>validateRetailProduct({...product,stockPieces:2.5}));});
test("cart reserves whole pieces and rejects stale prices",()=>{let cart=addRetailPieces([],product,3);cart=addRetailPieces(cart,product,2);assert.equal(retailTotal(cart),9975);assert.equal(retailChange(retailTotal(cart),10000),25);assert.throws(()=>addRetailPieces(cart,product,6));assert.throws(()=>addRetailPieces(cart,{...product,unitPriceCentavos:2000},1));assert.equal(setRetailQuantity(cart,product,0).length,0);});
test("retail CSV has independent prices and integer stock",()=>{const header="sku,name,category,unit_price,stock_pieces";const rows=parseRetailCatalog(header+"\nR1,Soap,Personal Care,19.95,20");assert.equal(rows[0].unitPriceCentavos,1995);assert.equal(rows[0].stockPieces,20);assert.throws(()=>parseRetailCatalog(header+"\nR1,Soap,Personal Care,19.95,2.5"));});

test("pack and piece selling draw from the same inventory units",()=>{const [piece,pack]=buildRetailOptions(1500,[{id:"pack-1",label:"Six pack",pieces:6,priceCentavos:8000}]);assert.equal(quoteSellingOption(piece,2).stockUnits,2);assert.equal(quoteSellingOption(pack,2).stockUnits,12);assert.equal(quoteSellingOption(pack,2).lineTotalCentavos,16000);assert.throws(()=>buildRetailOptions(1500,[{id:"pack-1",label:"Pack",pieces:1,priceCentavos:8000}]));assert.throws(()=>buildRetailOptions(1500,[{id:"pack-1",label:"Piece",pieces:6,priceCentavos:8000}]));});

test("stock updates require explicit counts and positive price",()=>{const h="sku,name,category,subcategory,unit_price,stock_pieces,low_stock_pieces";assert.throws(()=>parseRetailUpdate(h+"\nA,Water,Grocery,,15,,2"));assert.throws(()=>parseRetailUpdate(h+"\nA,Water,Grocery,,0,0,2"));assert.equal(parseRetailUpdate(h+"\nA,Water,Grocery,,15,0,2")[0].stockPieces,0);});
