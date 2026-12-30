import {buildRetailOptions} from "./retail-options";
import {quoteSellingOption,changeCentavos} from "../domain/selling";
import test from "node:test";
import assert from "node:assert/strict";
import {parseRetailPrice,validateRetailProduct} from "./retail-product";
import {parseRetailCatalog,parseRetailUpdate} from "./retail-csv";
import {addCanonicalPieces,setCanonicalPieceQuantity,canonicalTotal} from "../features/pos/canonical-cart";
import type {OperationalProduct} from "../db/operational-catalog";
const product={id:1,sku:"R001",name:"Soap",category:"Personal Care",subcategory:"",unitPriceCentavos:1995,stockPieces:10,lowStockPieces:2,imageUri:null};
test("retail prices use exact centavos",()=>{assert.equal(parseRetailPrice("19.95"),1995);assert.equal(parseRetailPrice("0.1"),10);assert.throws(()=>parseRetailPrice("1.005"));assert.throws(()=>parseRetailPrice("-1"));});
test("piece selling rejects fractional quantity and invalid stock",()=>{const option=buildRetailOptions(1995,[])[0];assert.equal(quoteSellingOption(option,3).lineTotalCentavos,5985);assert.throws(()=>quoteSellingOption(option,1.5));assert.throws(()=>validateRetailProduct({...product,stockPieces:2.5}));});
test("universal cart reserves whole pieces and rejects stale edits",()=>{const item:OperationalProduct={...product,stockUnit:"piece",stockQuantity:10,lowStockQuantity:2,quantityScale:1,allowValueSale:false,options:buildRetailOptions(1995,[])};let cart=addCanonicalPieces([],item,"piece",3);cart=addCanonicalPieces(cart,item,"piece",2);assert.equal(canonicalTotal(cart),9975);assert.equal(changeCentavos(canonicalTotal(cart),10000),25);assert.throws(()=>addCanonicalPieces(cart,item,"piece",6));assert.throws(()=>setCanonicalPieceQuantity(cart,0,1,{...item,options:buildRetailOptions(2000,[])}));assert.equal(setCanonicalPieceQuantity(cart,0,0,item).length,0);});
test("retail CSV has independent prices and integer stock",()=>{const header="sku,name,category,unit_price,stock_pieces";const rows=parseRetailCatalog(header+"\nR1,Soap,Personal Care,19.95,20");assert.equal(rows[0].unitPriceCentavos,1995);assert.equal(rows[0].stockPieces,20);assert.throws(()=>parseRetailCatalog(header+"\nR1,Soap,Personal Care,19.95,2.5"));});

test("pack and piece selling draw from the same inventory units",()=>{const [piece,pack]=buildRetailOptions(1500,[{id:"pack-1",label:"Six pack",pieces:6,priceCentavos:8000}]);assert.equal(quoteSellingOption(piece,2).stockUnits,2);assert.equal(quoteSellingOption(pack,2).stockUnits,12);assert.equal(quoteSellingOption(pack,2).lineTotalCentavos,16000);assert.throws(()=>buildRetailOptions(1500,[{id:"pack-1",label:"Pack",pieces:1,priceCentavos:8000}]));assert.throws(()=>buildRetailOptions(1500,[{id:"pack-1",label:"Piece",pieces:6,priceCentavos:8000}]));});

test("stock updates require explicit counts and positive price",()=>{const h="sku,name,category,subcategory,unit_price,stock_pieces,low_stock_pieces";assert.throws(()=>parseRetailUpdate(h+"\nA,Water,Grocery,,15,,2"));assert.throws(()=>parseRetailUpdate(h+"\nA,Water,Grocery,,0,0,2"));assert.equal(parseRetailUpdate(h+"\nA,Water,Grocery,,15,0,2")[0].stockPieces,0);});
