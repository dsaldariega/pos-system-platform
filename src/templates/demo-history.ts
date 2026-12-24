import {calculateSale} from "../utils/sales";
import type {NewProduct} from "./agrivet-product";
export const DEMO_DAYS=730;
/** Use calendar days in the device timezone, including across DST changes. */
export function demoCalendarDay(now:Date,daysAgo:number){const day=new Date(now);day.setDate(day.getDate()-daysAgo);day.setHours(0,0,0,0);return day;}
export function demoTimestamp(day:Date){return day.toISOString().slice(0,19).replace("T"," ");}
export type DemoLine={index:number;mode:"KILO"|"SACK"|"PESO";quantityKg:number;unitPrice:number;lineTotal:number;before:number;after:number;restock:number};
export type DemoSale={date:string;invoice:string;total:number;tender:number;change:number;lines:DemoLine[]};
/** Deterministic synthetic operations. The consumer applies them in chronological order. */
export function generateDemoHistory(products:readonly NewProduct[],now=new Date()):DemoSale[]{
 if(!products.length)return [];
 let seed=20261224;const random=(n:number)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 const balances=products.map(p=>Math.round(p.stock_qty*1000));
 const end=now.getTime(),sales:DemoSale[]=[];
 for(let day=DEMO_DAYS-1;day>=0;day--){
  const date=demoCalendarDay(now,day);
  const count=3+random(5);
  for(let j=0;j<count;j++){
   const time=new Date(date);time.setHours(8+j,random(60),0,0);
   if(time.getTime()>end)continue;
   const lines:DemoLine[]=[];
   const used=new Set<number>();
   const lineCount=1+random(3);
   for(let k=0;k<lineCount;k++){
    const index=random(products.length);if(used.has(index))continue;used.add(index);
    const p=products[index],mode=(["KILO","SACK","PESO"] as const)[random(3)];
    const input=mode==="KILO"?(1+random(20))/4:mode==="SACK"?1+random(2):50+random(16)*25;
    const q=calculateSale(input,mode,p.price_per_kg,p.sack_kg,p.sack_price),grams=Math.round(q.quantityKg*1000);
    const restock=balances[index]<grams?Math.max(grams-balances[index],100000+random(5)*25000):0;
    balances[index]+=restock;const before=balances[index];balances[index]-=grams;
    lines.push({index,mode,...q,before:before/1000,after:balances[index]/1000,restock:restock/1000});
   }
   if(!lines.length)continue;
   const cents=lines.reduce((sum,l)=>sum+Math.round(l.lineTotal*100),0),tender=Math.ceil(cents/5000)*5000;
   sales.push({date:demoTimestamp(time),invoice:"DEMO-"+String(sales.length+1).padStart(6,"0"),total:cents/100,tender:tender/100,change:(tender-cents)/100,lines});
  }
 }
 return sales;
}
