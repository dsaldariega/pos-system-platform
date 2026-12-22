import type {BusinessTemplateId} from "./types";
import type {StockUnit} from "../domain/selling";
export interface TemplateCapabilities{
 stockUnits:readonly StockUnit[];
 sellingModes:readonly ("PIECE"|"KILO"|"SACK"|"PESO"|"PACK"|"VARIANT")[];
 batchExpiry:boolean;
 variants:boolean;
 modifiers:boolean;
 recipeInventory:boolean;
 barcode:boolean;
 orderTypes:boolean;
}
/** Planned capabilities are distinct from availability. No unfinished feature is enabled by this registry. */
export const TEMPLATE_CAPABILITIES:Readonly<Record<BusinessTemplateId,TemplateCapabilities>>={
 agrivet:{stockUnits:["gram"],sellingModes:["KILO","SACK","PESO"],batchExpiry:true,variants:false,modifiers:false,recipeInventory:false,barcode:false,orderTypes:false},
 "general-retail":{stockUnits:["piece"],sellingModes:["PIECE","PACK"],batchExpiry:true,variants:true,modifiers:false,recipeInventory:false,barcode:true,orderTypes:false},
 "milk-tea-coffee":{stockUnits:["piece","gram"],sellingModes:["PIECE","VARIANT"],batchExpiry:true,variants:true,modifiers:true,recipeInventory:true,barcode:false,orderTypes:true},
 "restaurant-quick-service":{stockUnits:["piece","gram"],sellingModes:["PIECE","VARIANT"],batchExpiry:true,variants:true,modifiers:true,recipeInventory:true,barcode:false,orderTypes:true}
};
