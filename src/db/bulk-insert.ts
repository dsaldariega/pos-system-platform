import type {CheckoutDatabase} from "./universal-checkout";
type Value=string|number|null;
/** Trusted static SQL prefix and bounded bind batches; caller owns transaction. */
export async function insertBoundRows(db:Pick<CheckoutDatabase,"runAsync">,prefix:string,columns:number,rows:readonly (readonly Value[])[]){
 if(!Number.isSafeInteger(columns)||columns<1||columns>900||rows.some(row=>row.length!==columns))throw Error("Invalid bulk insert shape.");
 const limit=Math.floor(900/columns),tuple="("+Array(columns).fill("?").join(",")+")";
 for(let i=0;i<rows.length;i+=limit){const batch=rows.slice(i,i+limit);await db.runAsync(prefix+batch.map(()=>tuple).join(","),batch.flatMap(row=>[...row]));}
}
