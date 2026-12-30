import {getDb} from "./database";
import {serializeWrite} from "./write-queue";
import {readLegacyPending} from "./legacy-checkout-recovery";
import {recoverPersistedCheckout} from "./historical-checkout-completion";

export async function inspectHistoricalPending(id:string){
 return serializeWrite(async()=>{
  const db=await getDb(),pending=await readLegacyPending(db,id);
  if(!pending)return null;
  const saved=await db.getFirstAsync<{invoice:string}>("SELECT invoice FROM legacy_checkout_receipts WHERE business_id=? AND request_id=?",[id,pending.requestId]);
  return {pending,invoice:saved?.invoice??null};
 });
}
export type HistoricalPending=Awaited<ReturnType<typeof inspectHistoricalPending>>;
export async function resolveHistoricalCheckout(id:string,requestId:string,action:"recover"|"cancel"):Promise<string|null>{
 return serializeWrite(async()=>{
  const db=await getDb();let result:string|null=null;
  await db.withTransactionAsync(async()=>{result=await recoverPersistedCheckout(db,id,requestId,action);});
  return result;
 });
}
