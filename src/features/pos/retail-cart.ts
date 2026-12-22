import {validateRetailProduct,type RetailProductInput} from "../../templates/retail-product";
export type RetailProduct=RetailProductInput&{id:number};
export type RetailLine={product:RetailProduct;quantityPieces:number;unitPriceCentavos:number;lineTotalCentavos:number;mode:"PIECE"};
export function calculatePieceSale(quantityPieces:number,unitPriceCentavos:number){
 if(!Number.isSafeInteger(quantityPieces)||quantityPieces<=0)throw Error("Enter a positive whole number of pieces.");
 if(!Number.isSafeInteger(unitPriceCentavos)||unitPriceCentavos<=0)throw Error("Set a positive unit price.");
 const lineTotalCentavos=quantityPieces*unitPriceCentavos;
 if(!Number.isSafeInteger(lineTotalCentavos))throw Error("Sale total is outside the supported range.");
 return {quantityPieces,unitPriceCentavos,lineTotalCentavos,mode:"PIECE" as const};
}
export function retailTotal(lines:readonly RetailLine[]):number{
 const total=lines.reduce((sum,line)=>sum+line.lineTotalCentavos,0);
 if(!Number.isSafeInteger(total)||total<0)throw Error("Order total is outside the supported range.");
 return total;
}
export function setRetailQuantity(lines:readonly RetailLine[],product:RetailProduct,quantity:number):RetailLine[]{
 validateRetailProduct(product);
 if(!Number.isSafeInteger(quantity)||quantity<0)throw Error("Quantity must be a whole number.");
 if(quantity===0)return lines.filter(line=>line.product.id!==product.id);
 if(quantity>product.stockPieces)throw Error("Insufficient stock.");
 const old=lines.find(line=>line.product.id===product.id);
 if(old&&old.unitPriceCentavos!==product.unitPriceCentavos)throw Error("Price changed. Remove the product and add it again.");
 const line={product,...calculatePieceSale(quantity,product.unitPriceCentavos)};
 const next=old?lines.map(l=>l.product.id===product.id?line:l):[...lines,line];
 retailTotal(next);
 return next;
}
export function addRetailPieces(lines:readonly RetailLine[],product:RetailProduct,quantity:number):RetailLine[]{
 if(!Number.isSafeInteger(quantity)||quantity<=0)throw Error("Enter a positive whole number of pieces.");
 return setRetailQuantity(lines,product,(lines.find(l=>l.product.id===product.id)?.quantityPieces??0)+quantity);
}
export function retailChange(totalCentavos:number,tenderCentavos:number){
 if(!Number.isSafeInteger(totalCentavos)||totalCentavos<=0||!Number.isSafeInteger(tenderCentavos)||tenderCentavos<totalCentavos)throw Error("Tender must cover the order total.");
 return tenderCentavos-totalCentavos;
}
