import {test} from 'node:test';import assert from 'node:assert/strict';import {calculateKg,assertStockAvailable} from './sales';
test('Kilo, Sack and Peso inputs convert to kilograms',()=>{assert.equal(calculateKg(2,'KILO',40),2);assert.equal(calculateKg(1,'SACK',40),50);assert.equal(calculateKg(1,'SACK',40,20),20);assert.equal(calculateKg(1,'SACK',40,20),20);assert.equal(calculateKg(200,'PESO',40),5);});
test('invalid quantities and zero-price Peso mode are rejected',()=>{assert.throws(()=>calculateKg(0,'KILO',40));assert.throws(()=>calculateKg(100,'PESO',0));});
test('stock validation prevents overselling but accepts exact stock',()=>{assert.doesNotThrow(()=>assertStockAvailable(5,5));assert.throws(()=>assertStockAvailable(5.01,5));});
