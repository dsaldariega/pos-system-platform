import {getAvailableCapabilities} from "./capabilities";
import {validateSellingOption,type SellingOption} from "../domain/selling";
export type RetailPackInput={id:string;label:string;pieces:number;priceCentavos:number};
export function buildRetailOptions(priceCentavos:number,packs:readonly RetailPackInput[]):SellingOption[]{
 if(packs.length>10)throw Error("Up to 10 pack options per product.");
 const options:SellingOption[]=[{id:"piece",label:"Piece",stockUnit:"piece",stockPerOption:1,priceCentavos,quantityScale:1},...packs.map(p=>({id:p.id,label:p.label.trim(),stockUnit:"piece" as const,stockPerOption:p.pieces,priceCentavos:p.priceCentavos,quantityScale:1}))];
 assertRetailOptions(options);return options;
}
export function assertRetailOptions(options:readonly SellingOption[]){
 if(options.length<1||options.length>11)throw Error("Invalid number of Retail selling options.");
 const ids=new Set<string>(),labels=new Set<string>();
 for(const o of options){
  validateSellingOption(o);
  const label=o.label.trim().toLowerCase();
  if(ids.has(o.id)||labels.has(label))throw Error("Selling option names and IDs must be unique.");
  ids.add(o.id);labels.add(label);
  if(o.stockUnit!=="piece"||o.quantityScale!==1)throw Error("Retail options must use whole pieces.");
  if(o.id==="piece"?o.stockPerOption!==1:o.stockPerOption<2)throw Error("Pack options must contain at least two pieces.");
 }
 if(!ids.has("piece"))throw Error("A piece selling option is required.");
}

/** Menu items have one whole-item price; size-specific SKUs are separate products. */
export function assertPieceTemplateOptions(template:string,options:readonly SellingOption[]){assertRetailOptions(options);if(!getAvailableCapabilities(template).sellingModes.includes("PACK")&&options.length!==1)throw Error("Menu items support one price per SKU. Add a separate item for another size.");}
