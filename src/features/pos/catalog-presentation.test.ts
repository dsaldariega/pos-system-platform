import test from "node:test";
import assert from "node:assert/strict";
import {presentCanonicalProduct} from "./catalog-presentation";
import {appendCanonicalLine,canonicalTotal,checkoutLines} from "./canonical-cart";
import type {OperationalProduct} from "../../db/operational-catalog";
const product:OperationalProduct={id:1,sku:"A",name:"Water",category:"Beverages",subcategory:"",imageUri:null,stockUnit:"piece",stockQuantity:10,lowStockQuantity:2,quantityScale:1,allowValueSale:false,options:[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos:1500,quantityScale:1},{id:"pack",label:"Pack",stockUnit:"piece",stockPerOption:6,priceCentavos:8000,quantityScale:1}]};
test("catalog displays pieces without weight labels",()=>{const p=presentCanonicalProduct(product);assert.equal(p.stockLabel,"10 pcs");assert.equal(p.priceLabel,"₱15.00");assert.equal(p.priceUnit,"/piece");assert.equal(p.secondaryPriceLabel,"₱80.00 / Pack");});
test("canonical cart reserves stock across independent selling options",()=>{const a=appendCanonicalLine([],product,"pack",1);const b=appendCanonicalLine(a,product,"piece",4);assert.equal(canonicalTotal(b),14000);assert.throws(()=>appendCanonicalLine(b,product,"piece",1),/Insufficient/);assert.equal(checkoutLines(b)[0].inputUnits,1);assert.throws(()=>appendCanonicalLine([],product,"piece",1.5));});
