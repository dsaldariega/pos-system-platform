/** Comparison is against the complete preceding calendar period, not an extrapolation. */
export function salesPercentage(current:number,previous:number):number|null{
 if(!Number.isFinite(current)||!Number.isFinite(previous)||current<0||previous<=0)return null;
 const change=(current-previous)/previous*100;
 return Number.isFinite(change)?change:null;
}
export function stockHealth(out:number,low:number,total:number):"critical"|"restock"|"healthy"{
 const ratio=(out+low)/Math.max(1,total);
 return ratio>0.5?"critical":ratio>0.2?"restock":"healthy";
}
