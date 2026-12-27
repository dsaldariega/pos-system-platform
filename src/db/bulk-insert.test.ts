import test from "node:test";
import assert from "node:assert/strict";
import {insertBoundRows} from "./bulk-insert";
test("bulk insert preserves ordering, bind shape and bounded chunks",async()=>{
 const rows=Array.from({length:225},(_,i)=>[i,"item-"+i,null,0,1,2,3,4,5,6,7]);
 const calls:{sql:string;params:(string|number|null)[]}[]=[];
 const db={async runAsync(sql:string,params:(string|number|null)[]){calls.push({sql,params});}};
 await insertBoundRows(db,"INSERT INTO test VALUES",11,rows);
 assert.equal(calls.length,3);
 assert.ok(calls.every(c=>c.params.length<=900&&(c.sql.match(/\?/g)??[]).length===c.params.length));
 assert.deepEqual(calls.flatMap(c=>c.params),rows.flat());
 await assert.rejects(insertBoundRows(db,"INSERT INTO test VALUES",2,[[1]]));
 const before=calls.length;await insertBoundRows(db,"INSERT INTO test VALUES",2,[]);assert.equal(calls.length,before);
});
