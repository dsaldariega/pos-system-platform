import type {MigrationDatabase} from "./migrations";
export type PrecisionIssue={table:string;id:number;field:string;value:number;reason:string};
/** Read-only preflight: never silently round legacy balances or history. */
export function exactScaled(value:number,scale:number):number{
 const scaled=value*scale,nearest=Math.round(scaled);
 if(!Number.isFinite(value)||value<0||!Number.isSafeInteger(nearest)||Math.abs(scaled-nearest)>Math.min(1e-7,Number.EPSILON*Math.max(1,Math.abs(scaled))*4))throw Error("Value cannot be represented exactly in the canonical unit.");
 return nearest;
}
export async function auditLegacyPrecision(db:Pick<MigrationDatabase,"getAllAsync">):Promise<PrecisionIssue[]>{
 const specs={products:{price_per_kg:100,sack_price:100,sack_kg:1000,stock_qty:1000,low_stock_threshold:1000},sales:{subtotal:100,total_amount:100,amount_tendered:100,change_amount:100},sale_items:{quantity_kg:1000,unit_price:100,line_total:100}} as const;
 const issues:PrecisionIssue[]=[];
 for(const [table,fields] of Object.entries(specs)){
  const rows=await db.getAllAsync<Record<string,number>>("SELECT id,"+Object.keys(fields).join(",")+" FROM "+table);
  for(const row of rows)for(const [field,scale] of Object.entries(fields)){
   try{exactScaled(row[field],scale);}catch(e){issues.push({table,id:row.id,field,value:row[field],reason:e instanceof Error?e.message:String(e)});}
  }
 }
 return issues;
}
