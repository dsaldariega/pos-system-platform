import {calculateSale} from "../utils/sales";
import {validateSellingOption,quoteSellingOption,quoteStockByValue,type SellingOption,type SaleQuote} from "./selling";
/** Preserve the legacy AgriVet rounding convention for new gram-based orders.
 * Integer storage and stock movements remain canonical. Retail is unaffected.
 * Only exact displayed input units are accepted; no silent extra-decimal rounding. */
export function quoteAgriVetOption(option:SellingOption,inputUnits:number,mode:"quantity"|"value"):SaleQuote{
 validateSellingOption(option);
 if(!Number.isSafeInteger(inputUnits)||inputUnits<=0)throw Error("Invalid selling quantity.");
 if(option.stockUnit!=="gram")throw Error("AgriVet weight option required.");
 if(option.quantityScale!==1000||!["kilo","sack"].includes(option.id)||option.id==="kilo"&&option.stockPerOption!==1000)throw Error("Unsupported AgriVet selling option.");
 if(mode==="value"&&option.id!=="kilo")throw Error("Value selling requires a kilo option.");
 const price=option.priceCentavos/100;
 const saleMode=mode==="value"?"PESO":option.id==="sack"?"SACK":"KILO";
 const input=inputUnits/(mode==="value"?100:1000);
 const result=calculateSale(input,saleMode,price,option.stockPerOption/1000,price);
 const stockUnits=Math.round(result.quantityKg*1000),lineTotalCentavos=Math.round(result.lineTotal*100);
 if(!Number.isSafeInteger(stockUnits)||stockUnits<=0||!Number.isSafeInteger(lineTotalCentavos)||lineTotalCentavos<=0)throw Error("Sale is outside the supported range.");
 return {optionId:option.id,stockUnit:option.stockUnit,inputUnits,stockUnits,lineTotalCentavos,priceCentavos:option.priceCentavos};
}
/** Shared cart and checkout dispatch; weight is currently only offered by AgriVet.
 * Explicit legacy mode is required for future weight-based templates to opt in. */
export function quoteOperationalOption(option:SellingOption,inputUnits:number,mode:"quantity"|"value",legacyAgriVet:boolean):SaleQuote{
 if(legacyAgriVet)return quoteAgriVetOption(option,inputUnits,mode);
 return mode==="value"?quoteStockByValue(option,inputUnits):quoteSellingOption(option,inputUnits);
}
