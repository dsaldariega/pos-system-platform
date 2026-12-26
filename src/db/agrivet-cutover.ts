import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
import {auditLegacyPrecision,exactScaled} from "./legacy-precision";
import {previewLegacyCatalog} from "./legacy-conversion";
import {readUniversalTables,insertUniversalTables} from "./universal-persistence";
import {universalNames} from "./universal-backup";
import {assertNoPending} from "./recovery-core";
import {assertAgriVetOptions} from "../templates/agrivet-options";
import type {SellingOption} from "../domain/selling";
export type CutoverPreview={businessId:string;products:number;stockGrams:number;sales:number;saleItems:number;activity:number;blockers:string[]};
/** Read-only preflight. Run on an exclusive or serialized connection. */
export async function inspectAgriVetCutover(db:CheckoutDatabase,businessId:string):Promise<CutoverPreview>{
 const profiles=await db.getAllAsync<Row>("SELECT id,template_id,operational_engine FROM business_profiles");
 if(profiles.length!==1||profiles[0].id!==businessId||profiles[0].template_id!=="agrivet"||profiles[0].operational_engine!=="legacy")throw Error("Expected one active legacy AgriVet business.");
 const blockers:string[]=[];
 if((await db.getAllAsync("PRAGMA foreign_key_check")).length)blockers.push("Database relationship validation failed.");
 if((await db.getAllAsync<{integrity_check:string}>("PRAGMA integrity_check")).some(r=>r.integrity_check!=="ok"))blockers.push("Database integrity check failed.");
 try{await assertNoPending(db);}catch(e){blockers.push(String(e));}
 for(const table of universalNames)if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM "+table))?.n)blockers.push("Existing canonical records: "+table);
 for(const table of ["products","sales","sale_items","audit_logs","business_categories"])if((await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM "+table+" WHERE business_id<>? OR business_id IS NULL",[businessId]))?.n)blockers.push("Unexpected business ownership: "+table);
 const issues=await auditLegacyPrecision(db);for(const issue of issues)blockers.push(issue.table+" #"+issue.id+" "+issue.field+": "+issue.reason);
 const products=await db.getAllAsync<Row>("SELECT * FROM products WHERE business_id=? ORDER BY id",[businessId]);
 let stockGrams=0;
 for(const p of products){
  if(Number(p.price_per_kg)<=0&&Number(p.sack_price)<=0)blockers.push("Product "+p.sku+" has no positive selling price.");
  if(Number(p.allow_peso_sale)===1&&Number(p.price_per_kg)<=0)blockers.push("Product "+p.sku+" enables peso selling without a positive kilo price.");
  try{stockGrams+=exactScaled(Number(p.stock_qty),1000);if(!Number.isSafeInteger(stockGrams))throw Error("Stock total outside supported range.");}catch(e){blockers.push("Product "+p.sku+": "+String(e));}
 }
 const count=async(table:string)=>(await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM "+table+" WHERE business_id=?",[businessId]))?.n??0;
 if(!blockers.length){try{
  const preview=previewLegacyCatalog(businessId,products,new Date().toISOString());
  for(const p of preview.universal_products){
   const options: SellingOption[]=preview.selling_options.filter(o=>o.product_id===p.id).map(o=>({id:String(o.id),label:String(o.label),stockUnit:"gram",stockPerOption:Number(o.stock_per_option),priceCentavos:Number(o.price_centavos),quantityScale:Number(o.quantity_scale)}));
   assertAgriVetOptions(options,p.allow_value_sale===1);
  }
 }catch(e){blockers.push(String(e));}}
 return {businessId,products:products.length,stockGrams,sales:await count("sales"),saleItems:await count("sale_items"),activity:await count("audit_logs"),blockers};
}
/** Snapshot must be a verified standalone database copy; caller owns an exclusive connection or the shared write queue. */
async function runCutover(db:CheckoutDatabase,businessId:string,snapshot:()=>Promise<void>,activate:boolean){
 const initial=await inspectAgriVetCutover(db,businessId);if(initial.blockers.length)throw Error(initial.blockers.join("; "));
 await snapshot();
 await db.execAsync("BEGIN IMMEDIATE");
 try{
 const report=await inspectAgriVetCutover(db,businessId);if(report.blockers.length)throw Error(report.blockers.join("; "));
 const products=await db.getAllAsync<Row>("SELECT * FROM products WHERE business_id=? ORDER BY id",[businessId]);
 const expected=previewLegacyCatalog(businessId,products,new Date().toISOString());
 await insertUniversalTables(db,businessId,expected);
 const actual=await readUniversalTables(db,businessId);
 if(actual.universal_products.length!==report.products||actual.universal_products.reduce((n,p)=>n+Number(p.stock_units),0)!==report.stockGrams||actual.selling_options.length!==expected.selling_options.length)throw Error("Catalog reconciliation failed.");
 for(const p of expected.universal_products){const saved=actual.universal_products.find(x=>x.id===p.id);if(!saved||Object.keys(p).some(k=>saved[k]!==p[k]))throw Error("Product reconciliation failed: "+p.id);}
 for(const o of expected.selling_options){const saved=actual.selling_options.find(x=>x.product_id===o.product_id&&x.id===o.id);if(!saved||Object.keys(o).some(k=>saved[k]!==o[k]))throw Error("Selling option reconciliation failed.");}
 if((await db.getAllAsync("PRAGMA foreign_key_check")).length)throw Error("Cutover relationship check failed.");
 if(activate){
  await db.runAsync("UPDATE business_profiles SET operational_engine='universal' WHERE id=? AND operational_engine='legacy'",[businessId]);
  if(!(await db.getFirstAsync("SELECT id FROM business_profiles WHERE id=? AND operational_engine='universal'",[businessId])))throw Error("Engine activation failed.");
  await db.execAsync("COMMIT");
 }else await db.execAsync("ROLLBACK");
 return report;
 }catch(e){try{await db.execAsync("ROLLBACK");}catch{/* preserve failure */}throw e;}
}

export function stageAgriVetCutover(db:CheckoutDatabase,businessId:string,snapshot:()=>Promise<void>){return runCutover(db,businessId,snapshot,false);}
export function activateAgriVetCutover(db:CheckoutDatabase,businessId:string,snapshot:()=>Promise<void>,confirmation:string){
 if(confirmation!=="UPGRADE POS")throw Error("Type UPGRADE POS to confirm.");
 return runCutover(db,businessId,snapshot,true);
}
