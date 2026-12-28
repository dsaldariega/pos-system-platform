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

import {DatabaseSync} from "node:sqlite";
test("bounded inserts remain atomic across chunks in the caller transaction",async()=>{
 const sqlite=new DatabaseSync(":memory:");
 try{
  sqlite.exec("CREATE TABLE restored(id INTEGER PRIMARY KEY,value TEXT CHECK(value<>'bad')); BEGIN");
  const db={async runAsync(sql:string,params:(string|number|null)[]){return sqlite.prepare(sql).run(...params);}};
  const rows=Array.from({length:901},(_,i)=>[i+1,i===900?"bad":"ok"]);
  await assert.rejects(insertBoundRows(db,"INSERT INTO restored(id,value) VALUES ",2,rows));
  sqlite.exec("ROLLBACK");
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM restored").get()?.n,0);
  sqlite.exec("BEGIN");
  await insertBoundRows(db,"INSERT INTO restored(id,value) VALUES ",2,rows.map(([id])=>[id,"ok"]));
  sqlite.exec("COMMIT");
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM restored").get()?.n,901);
 }finally{sqlite.close();}
});
