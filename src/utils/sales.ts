import type {SaleMode} from '@/types';
export const DEFAULT_SACK_KG = 50;
export function calculateKg(input:number,mode:SaleMode,pricePerKg:number,sackKg=DEFAULT_SACK_KG):number {
  if(!Number.isFinite(input)||input<=0)throw new Error('Quantity must be greater than zero.');
  let result:number;
  if(mode==='KILO')result=input;
  else if(mode==='SACK')result=input*sackKg;
  else {if(!Number.isFinite(pricePerKg)||pricePerKg<=0)throw new Error('Set a valid price per kilo before using Peso mode.');result=input/pricePerKg;}
  if(!Number.isFinite(result)||result<=0)throw new Error('Quantity is outside the supported range.');
  return result;
}
export function assertStockAvailable(requestedKg:number,remainingKg:number):void {
  if(!Number.isFinite(requestedKg)||requestedKg<=0)throw new Error('Requested quantity must be greater than zero.');
  if(!Number.isFinite(remainingKg)||remainingKg<0||requestedKg>remainingKg+1e-8)throw new Error('Requested quantity exceeds the remaining stock for this order.');
}
