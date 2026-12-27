import type {MigrationDatabase} from "./migrations";
const TABLES=["universal_products","selling_options","stock_movements","universal_sale_items"] as const;
const oldConstraint="stock_unit IN ('piece','gram')";
const newConstraint="stock_unit IN ('piece','gram','millimeter','milliliter')";
/** Caller owns an exclusive transaction with foreign_keys OFF and legacy_alter_table ON.
 * Copy every existing column, recreate explicit indexes/triggers, and verify both directions before dropping the source.
 */
export async function widenMeasurementConstraints(db:MigrationDatabase){
 for(const table of TABLES){
  const source=await db.getFirstAsync<{sql:string}>("SELECT sql FROM sqlite_master WHERE type='table' AND name='"+table+"'");
  if(!source?.sql)throw Error("Missing measurement table: "+table);
  if(source.sql.includes(newConstraint))continue;
  if(!source.sql.includes(oldConstraint))throw Error("Unrecognized stock unit constraint: "+table);
  const temp=table+"_unit_upgrade";
  const columns=(await db.getAllAsync<{name:string}>("PRAGMA table_info("+table+")")).map(v=>'"'+v.name.replace(/"/g,'""')+'"').join(",");
  const objects=await db.getAllAsync<{sql:string}>("SELECT sql FROM sqlite_master WHERE tbl_name='"+table+"' AND type IN ('index','trigger') AND sql IS NOT NULL");
  const seq=table==="stock_movements"?await db.getFirstAsync<{seq:number}>("SELECT seq FROM sqlite_sequence WHERE name='stock_movements'"):null;
  const sql=source.sql.replace(/^CREATE TABLE\s+(?:"[^"]+"|`[^`]+`|\[[^\]]+\]|\S+?)\s*\(/i,"CREATE TABLE "+temp+" (").replaceAll(oldConstraint,newConstraint);
  if(!sql.startsWith("CREATE TABLE "+temp+" ("))throw Error("Cannot prepare measurement migration.");
  await db.execAsync(sql);
  await db.execAsync("INSERT INTO "+temp+"("+columns+") SELECT "+columns+" FROM "+table);
  const count=(await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM "+table))?.n;
  if(count!==(await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM "+temp))?.n||
    await db.getFirstAsync("SELECT "+columns+" FROM "+table+" EXCEPT SELECT "+columns+" FROM "+temp+" LIMIT 1")||
    await db.getFirstAsync("SELECT "+columns+" FROM "+temp+" EXCEPT SELECT "+columns+" FROM "+table+" LIMIT 1"))throw Error("Measurement migration record mismatch: "+table);
  await db.execAsync("DROP TABLE "+table+"; ALTER TABLE "+temp+" RENAME TO "+table);
  for(const obj of objects)await db.execAsync(obj.sql);
  if(seq&&Number.isSafeInteger(seq.seq)){
   await db.execAsync("INSERT INTO sqlite_sequence(name,seq) SELECT 'stock_movements',"+seq.seq+" WHERE NOT EXISTS(SELECT 1 FROM sqlite_sequence WHERE name='stock_movements'); UPDATE sqlite_sequence SET seq=MAX(seq,"+seq.seq+") WHERE name='stock_movements'");
  }
 }
}
