import {validateSellingOption,type SellingOption} from "../domain/selling";
export function buildAgriVetOptions(kiloPrice:number,sackGrams:number,sackPrice:number,allowValueSale:boolean):SellingOption[]{
 const options:SellingOption[]=[];
 if(![kiloPrice,sackPrice].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error("Invalid selling price.");
 if(kiloPrice>0)options.push({id:"kilo",label:"Kilo",stockUnit:"gram",stockPerOption:1000,priceCentavos:kiloPrice,quantityScale:1000});
 if(sackPrice>0)options.push({id:"sack",label:"Sack",stockUnit:"gram",stockPerOption:sackGrams,priceCentavos:sackPrice,quantityScale:1000});
 assertAgriVetOptions(options,allowValueSale);return options;
}
export function assertAgriVetOptions(options:readonly SellingOption[],allowValueSale:boolean){
 if(!options.length||options.length>2||new Set(options.map(o=>o.id)).size!==options.length)throw Error("Choose at least one distinct AgriVet selling option.");
 for(const o of options){validateSellingOption(o);if(o.stockUnit!=="gram"||o.quantityScale!==1000||!["kilo","sack"].includes(o.id)||(o.id==="kilo"&&o.stockPerOption!==1000))throw Error("Invalid AgriVet selling option.");}
 if(allowValueSale&&!options.some(o=>o.id==="kilo"))throw Error("Peso selling requires a positive kilo price.");
}
