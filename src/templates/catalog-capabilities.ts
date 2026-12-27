import {getAvailableCapabilities,type TemplateCapabilities} from "./capabilities";
import {assertAgriVetOptions} from "./agrivet-options";
import {assertRetailOptions} from "./retail-options";
import {validateSellingOption,type SellingOption,type StockUnit} from "../domain/selling";
import {validDateKey} from "../features/pos/report-period";

type CatalogCapabilitiesInput={barcodes?:readonly string[];service?:boolean;ingredientOnly?:boolean;stockUnit:StockUnit;options:readonly SellingOption[];allowValueSale:boolean;batchNumber?:string|null;expiryDate?:string|null};
/** Shared policy for setup, catalog writes and backup imports. */
export function assertCatalogCapabilities(source:string|TemplateCapabilities,p:CatalogCapabilitiesInput){
 const caps=typeof source==="string"?getAvailableCapabilities(source):source;
 if(p.barcodes?.length&&!caps.barcode)throw Error("Barcodes are disabled for this business.");
 if(p.service){if(!caps.services||p.ingredientOnly||p.stockUnit!=="piece"||p.allowValueSale||p.batchNumber||p.expiryDate||p.options.length!==1)throw Error("Invalid service configuration.");assertServiceOption(p.options[0]);return;}
 if(!caps.stockUnits.includes(p.stockUnit))throw Error("Inventory unit is unavailable for this template.");
 if(p.options.some(o=>o.stockUnit!==p.stockUnit))throw Error("Selling option unit mismatch.");
 if(p.allowValueSale&&!caps.sellingModes.includes("PESO"))throw Error("Value selling is unavailable for this template.");
 if(!caps.batchExpiry&&(p.batchNumber||p.expiryDate))throw Error("Batch and expiry are not enabled for this template.");
 if(p.expiryDate&&!validDateKey(p.expiryDate))throw Error("Expiry must be a valid YYYY-MM-DD date.");
 if(p.ingredientOnly){if(!caps.recipeInventory||p.options.length||p.allowValueSale)throw Error("Ingredient-only stock is unavailable or has selling options.");return;}
 if(!p.options.length)throw Error("Selling options required.");
 if(p.stockUnit==="gram"){if(p.options.some(o=>!caps.sellingModes.includes(o.id==="kilo"?"KILO":"SACK")))throw Error("Gram-based stock is ingredient-only for this template.");assertAgriVetOptions(p.options,p.allowValueSale);}
 else if(p.stockUnit==="piece"){assertRetailOptions(p.options);if(!caps.sellingModes.includes("PIECE")||!caps.sellingModes.includes("PACK")&&p.options.length!==1)throw Error("Piece or pack selling is unavailable for this business.");}
 else{if(p.options.length!==1||p.allowValueSale)throw Error("Measured inventory requires one selling option.");assertCheckoutCapability(caps,p.options[0],"quantity");}
}
export function assertCheckoutCapability(source:string|TemplateCapabilities,option:SellingOption,mode:"quantity"|"value"){
 const caps=typeof source==="string"?getAvailableCapabilities(source):source;
 validateSellingOption(option);
 if(!caps.stockUnits.includes(option.stockUnit))throw Error("Inventory unit is unavailable for this template.");
 const sellingMode=mode==="value"?"PESO":option.stockUnit==="piece"?(option.id==="piece"?"PIECE":"PACK"):option.id==="kilo"?"KILO":option.id==="sack"?"SACK":option.stockUnit==="millimeter"&&option.id==="meter"?"METER":option.stockUnit==="milliliter"&&option.id==="liter"?"LITER":null;
 if(!sellingMode||!caps.sellingModes.includes(sellingMode))throw Error("Selling option is unavailable for this template.");
 if(option.stockUnit==="gram")assertAgriVetOptions([option],mode==="value");
 else if(option.stockUnit==="piece"){if(mode!=="quantity"||(option.id==="piece"?option.stockPerOption!==1:option.stockPerOption<2))throw Error("Invalid piece selling option.");}
 else if(mode!=="quantity"||option.quantityScale!==1000||option.stockPerOption!==1000||option.id!==(option.stockUnit==="millimeter"?"meter":"liter"))throw Error("Invalid measured selling option.");
}

export function assertServiceOption(option:SellingOption){validateSellingOption(option);if(option.id!=="piece"||option.stockUnit!=="piece"||option.stockPerOption!==1||option.quantityScale!==1)throw Error("Services require one whole-service selling option.");}
