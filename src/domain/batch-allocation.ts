import {validDateKey} from "../features/pos/report-period";
export type StockLot={id:string;quantity:number;expiryDate:string|null;receivedAt:string};
export type LotAllocation={lotId:string;quantity:number};
/** Pure FEFO planner. No writes; callers must re-read balances inside the eventual checkout transaction.
 * Expiry date is inclusive by default; a policy may explicitly exclude due-today lots.
 * Unknown expiry is last unless an expiry date is required by the template.
 */
export function allocateStockLots(lots:readonly StockLot[],requested:number,today:string,policy:{requireExpiry?:boolean;excludeDueToday?:boolean}={}):LotAllocation[]{
 if(!Number.isSafeInteger(requested)||requested<=0||!validDateKey(today))throw Error("Invalid lot allocation request.");
 const seen=new Set<string>();
 for(const lot of lots){
  if(!lot.id.trim()||seen.has(lot.id)||!Number.isSafeInteger(lot.quantity)||lot.quantity<0||!Number.isFinite(Date.parse(lot.receivedAt))||(lot.expiryDate!==null&&!validDateKey(lot.expiryDate)))throw Error("Invalid or duplicate stock lot.");
  seen.add(lot.id);
 }
 const eligible=lots.filter(l=>l.quantity>0&&(l.expiryDate===null?!policy.requireExpiry:l.expiryDate>today||(!policy.excludeDueToday&&l.expiryDate===today)))
  .sort((a,b)=>(a.expiryDate??"9999-12-31").localeCompare(b.expiryDate??"9999-12-31")||Date.parse(a.receivedAt)-Date.parse(b.receivedAt)||a.id.localeCompare(b.id));
 let remaining=requested;const result:LotAllocation[]=[];
 for(const lot of eligible){if(!remaining)break;const quantity=Math.min(remaining,lot.quantity);result.push({lotId:lot.id,quantity});remaining-=quantity;}
 if(remaining)throw Error("Insufficient eligible lot stock.");
 return result;
}
