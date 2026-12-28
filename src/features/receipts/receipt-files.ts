import * as FS from "expo-file-system/legacy";
let epoch=0;
export const receiptEpoch=()=>epoch;
export function receiptDirectory(){if(!FS.documentDirectory)throw Error("Local receipt storage unavailable.");return FS.documentDirectory+"unipos-receipts/";}
export function assertReceiptEpoch(expected:number){if(epoch!==expected)throw Error("Business records changed. Generate the receipt from current sales history.");}
/** Invoke after committed restore/reset while still holding the database write queue. */
export async function invalidateReceiptFiles(){
 epoch++;
 if(FS.documentDirectory)await FS.deleteAsync(receiptDirectory(),{idempotent:true}).catch(()=>{});
}
