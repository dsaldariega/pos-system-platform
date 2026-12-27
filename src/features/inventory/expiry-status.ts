import {localDateKey,validDateKey} from "../pos/report-period";
export const DEFAULT_EXPIRY_WARNING_DAYS=30;
export type ExpiryStatus="expired"|"due-today"|"expiring-soon"|"current"|"unknown";
/** Date-only SKU metadata, not multi-lot inventory. */
export function expiryStatus(value:string|null|undefined,today=localDateKey(new Date()),warningDays=DEFAULT_EXPIRY_WARNING_DAYS):ExpiryStatus{
 if(!value||!validDateKey(value)||!validDateKey(today))return "unknown";
 if(!Number.isSafeInteger(warningDays)||warningDays<0)throw Error("Invalid expiry warning interval.");
 const difference=(Date.parse(value+"T00:00:00Z")-Date.parse(today+"T00:00:00Z"))/86400000;
 return difference<0?"expired":difference===0?"due-today":difference<=warningDays?"expiring-soon":"current";
}
export function expiryAlertLabel(value:string|null|undefined,today?:string){
 const status=expiryStatus(value,today);
 return status==="expired"?"Expired":status==="due-today"?"Expires today":status==="expiring-soon"?"Expiring soon":null;
}
