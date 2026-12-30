import type {CheckoutDatabase} from "./universal-checkout";
import type {StockUnit} from "../domain/selling";
import {numberRule,parseRequiredNumericInput} from "../utils/input-validation";
import {normalizeSerial} from "./serial-inventory";
export type StockCount={productId:number;lotId?:number;unit:StockUnit;expected:number;counted:number};
export async function stockRevision(db:CheckoutDatabase,businessId:string){
 return (await db.getFirstAsync<{n:number}>("SELECT COALESCE(MAX(id),0) n FROM stock_movements WHERE business_id=?",[businessId]))!.n;
}
export function parseStockCount(text:string,scale:number){
 if(scale!==1&&scale!==100&&scale!==1000)throw Error("Unsupported stock scale.");
 return parseRequiredNumericInput(text,numberRule("Stock count",scale,{allowZero:true}));
}
export function compareSerialCount(expected:readonly string[],text:string){
 const counted=text.split(/[\n,;]+/).map(s=>s.trim()).filter(Boolean).map(normalizeSerial);
 if(new Set(counted).size!==counted.length)throw Error("Duplicate counted serial numbers.");
 const actual=new Set(counted),known=new Set(expected);
 return {missing:expected.filter(s=>!actual.has(s)),unexpected:counted.filter(s=>!known.has(s))};
}
