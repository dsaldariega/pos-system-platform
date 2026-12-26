/** Canonical quantities: pieces or grams. Money: PHP centavos. No floating-point multiplication. */
export const STOCK_UNITS=["piece","gram","millimeter","milliliter"] as const;
export type StockUnit=(typeof STOCK_UNITS)[number];
export function isStockUnit(value:unknown):value is StockUnit{return STOCK_UNITS.some(u=>u===value);}
export const stockScale=(unit:StockUnit)=>unit==="piece"?1:1000;
export const stockLabel=(unit:StockUnit)=>unit==="piece"?"pcs":unit==="gram"?"kg":unit==="millimeter"?"m":"L";
export function formatStock(value:number,unit:StockUnit){return String(value/stockScale(unit))+" "+stockLabel(unit);}
export function measuredOption(unit:"millimeter"|"milliliter",priceCentavos:number):SellingOption{
 const o:SellingOption={id:unit==="millimeter"?"meter":"liter",label:unit==="millimeter"?"Meter":"Liter",stockUnit:unit,stockPerOption:1000,priceCentavos,quantityScale:1000};validateSellingOption(o);return o;
}
export type SellingOption={id:string;label:string;stockUnit:StockUnit;stockPerOption:number;priceCentavos:number;quantityScale:number};
export type SaleQuote={optionId:string;stockUnit:StockUnit;inputUnits:number;stockUnits:number;lineTotalCentavos:number;priceCentavos:number};
function positive(value:number,label:string){if(!Number.isSafeInteger(value)||value<=0)throw Error(label+" must be a positive safe integer.");}
export function validateSellingOption(option:SellingOption){
 if(!option.id.trim()||!option.label.trim()||!isStockUnit(option.stockUnit))throw Error("Invalid selling option.");
 positive(option.stockPerOption,"Stock per option");positive(option.priceCentavos,"Price");positive(option.quantityScale,"Quantity scale");
 if(option.stockUnit==="piece"&&option.quantityScale!==1)throw Error("Piece-based options require whole quantities.");
}
function roundRatio(numerator:bigint,denominator:bigint):number{
 const value=Number((numerator+denominator/2n)/denominator);
 positive(value,"Calculated amount");return value;
}
export function quoteSellingOption(option:SellingOption,inputUnits:number):SaleQuote{
 validateSellingOption(option);positive(inputUnits,"Quantity");
 const denominator=BigInt(option.quantityScale),input=BigInt(inputUnits);
 const numerator=input*BigInt(option.stockPerOption);
 if((option.stockUnit==="millimeter"||option.stockUnit==="milliliter")&&numerator%denominator!==0n)throw Error("Quantity cannot be represented in the base stock unit.");
 const stockUnits=roundRatio(numerator,denominator);
 const lineTotalCentavos=roundRatio(input*BigInt(option.priceCentavos),denominator);
 return {optionId:option.id,stockUnit:option.stockUnit,inputUnits,stockUnits,lineTotalCentavos,priceCentavos:option.priceCentavos};
}
/** Peso-value sales use the entered tender value as the line total, not rounded weight times price. */
export function quoteStockByValue(option:SellingOption,amountCentavos:number):SaleQuote{
 validateSellingOption(option);positive(amountCentavos,"Amount");
 if(option.stockUnit!=="gram"||option.stockPerOption!==1000)throw Error("Value-based selling requires a per-kilo option.");
 return {optionId:option.id,stockUnit:option.stockUnit,inputUnits:amountCentavos,stockUnits:roundRatio(BigInt(amountCentavos)*1000n,BigInt(option.priceCentavos)),lineTotalCentavos:amountCentavos,priceCentavos:option.priceCentavos};
}
export function sumCentavos(values:readonly number[]):number{
 let total=0;for(const value of values){if(!Number.isSafeInteger(value)||value<0)throw Error("Invalid monetary amount.");total+=value;if(!Number.isSafeInteger(total))throw Error("Order total is outside the supported range.");}return total;
}
export function changeCentavos(total:number,tender:number):number{
 positive(total,"Order total");if(!Number.isSafeInteger(tender)||tender<total)throw Error("Tender must cover the order total.");return tender-total;
}
