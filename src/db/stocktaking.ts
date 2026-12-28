import type {CheckoutDatabase} from "./universal-checkout";
import type {StockUnit} from "../domain/selling";
import {parseScaledInput} from "../features/pos/quantity-input";
import {normalizeSerial} from "./serial-inventory";
export type StockCount={productId:number;lotId?:number;unit:StockUnit;expected:number;counted:number};
export async function stockRevision(db:CheckoutDatabase,businessId:string){
 return (await db.getFirstAsync<{n:number}>("SELECT COALESCE(MAX(id),0) n FROM stock_movements WHERE business_id=?",[businessId]))!.n;
}
export function parseStockCount(text:string,scale:number){
 const value=text.trim();
 if(scale===1?/^0+$/.test(value):/^0+(?:\.0{1,3})?$/.test(value))return 0;
 return parseScaledInput(value,scale);
}
export function compareSerialCount(expected:readonly string[],text:string){
 const counted=text.split(/[\n,;]+/).map(s=>s.trim()).filter(Boolean).map(normalizeSerial);
 if(new Set(counted).size!==counted.length)throw Error("Duplicate counted serial numbers.");
 const actual=new Set(counted),known=new Set(expected);
 return {missing:expected.filter(s=>!actual.has(s)),unexpected:counted.filter(s=>!known.has(s))};
}
