import {isAvailableTemplate,type BusinessTemplateId} from "./types";
import type {StockUnit} from "../domain/selling";
export type SellingMode="PIECE"|"KILO"|"SACK"|"PESO"|"PACK"|"VARIANT"|"METER"|"LITER";
export interface TemplateCapabilities{
 stockUnits:readonly StockUnit[];
 sellingModes:readonly SellingMode[];
 services:boolean;batchExpiry:boolean;variants:boolean;modifiers:boolean;recipeInventory:boolean;barcode:boolean;orderTypes:boolean;
}
export type Engine="legacy"|"universal";
export type CapabilityProfile={engine:Engine|null;available:TemplateCapabilities;planned:TemplateCapabilities};
const none:TemplateCapabilities={stockUnits:[],sellingModes:[],services:false,batchExpiry:false,variants:false,modifiers:false,recipeInventory:false,barcode:false,orderTypes:false};
const agrivet:TemplateCapabilities={...none,services:true,stockUnits:["gram"],sellingModes:["KILO","SACK","PESO"],batchExpiry:true};
const retail:TemplateCapabilities={...none,services:true,stockUnits:["piece","millimeter","milliliter"],sellingModes:["PIECE","PACK","METER","LITER"],batchExpiry:true,variants:true};
const menu:TemplateCapabilities={...none,services:true,stockUnits:["piece","gram","milliliter"],sellingModes:["PIECE","LITER"],variants:true,batchExpiry:true,recipeInventory:true,modifiers:true};
const hardware:TemplateCapabilities={...retail,stockUnits:["piece","gram","millimeter","milliliter"],sellingModes:["PIECE","PACK","KILO","SACK","METER","LITER"],barcode:true};
const grocery:TemplateCapabilities={...retail,stockUnits:["piece"],sellingModes:["PIECE","PACK"],barcode:true};
const medical:TemplateCapabilities={...grocery};
const custom:TemplateCapabilities={...none,stockUnits:["piece"],sellingModes:["PIECE"],barcode:true};
const food:TemplateCapabilities={...menu,stockUnits:["piece","gram","milliliter"],sellingModes:["PIECE","LITER","VARIANT"],batchExpiry:true,variants:true,modifiers:true,recipeInventory:true,orderTypes:true};
/** Single capability source. Planned features are never authorization to perform an operation. */
export const CAPABILITY_PROFILES:Readonly<Record<BusinessTemplateId,CapabilityProfile>>={
 agrivet:{engine:"universal",available:agrivet,planned:agrivet},
 "general-retail":{engine:"universal",available:retail,planned:{...retail,batchExpiry:true,variants:true,barcode:true}},
 "milk-tea-coffee":{engine:"universal",available:menu,planned:food},
 "restaurant-quick-service":{engine:"universal",available:menu,planned:food},
 "hardware-construction":{engine:"universal",available:hardware,planned:hardware},
 "grocery-convenience":{engine:"universal",available:grocery,planned:grocery},
 "pharmacy-medical-supplies":{engine:"universal",available:medical,planned:medical},
 "custom-business":{engine:"universal",available:custom,planned:custom}
};
export function getCapabilityProfile(id:BusinessTemplateId){const p=CAPABILITY_PROFILES[id];if(!p)throw Error("Unknown business template.");return p;}
/** Compatibility projection for existing planning consumers. */
export const TEMPLATE_CAPABILITIES:Readonly<Record<BusinessTemplateId,TemplateCapabilities>>={
 agrivet:CAPABILITY_PROFILES.agrivet.planned,"general-retail":CAPABILITY_PROFILES["general-retail"].planned,
 "milk-tea-coffee":CAPABILITY_PROFILES["milk-tea-coffee"].planned,"restaurant-quick-service":CAPABILITY_PROFILES["restaurant-quick-service"].planned,
 "hardware-construction":hardware,"grocery-convenience":grocery,"pharmacy-medical-supplies":medical,"custom-business":custom
};
export function assertTemplateEngine(id:BusinessTemplateId,engine:string){
 // Existing v1.0.0 AgriVet installations remain readable until the verified migration.
 if(id==="agrivet"&&engine==="legacy")return;
 if(getCapabilityProfile(id).engine!==engine)throw Error("Unsupported template and operational engine combination.");
}
export function assertAvailableStockUnit(id:BusinessTemplateId,unit:StockUnit){
 if(!getCapabilityProfile(id).available.stockUnits.includes(unit))throw Error("Inventory unit is unavailable for this template.");
}

/** Resolve implemented capabilities only. */
export function getAvailableCapabilities(id:string):TemplateCapabilities{
 if(!isAvailableTemplate(id))throw Error("Unknown or unavailable business template.");
 return getCapabilityProfile(id).available;
}
