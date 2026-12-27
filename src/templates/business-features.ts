import {getAvailableCapabilities,type TemplateCapabilities,type SellingMode} from "./capabilities";
import type {StockUnit} from "../domain/selling";
export const FEATURE_GROUPS=[
 {label:"Selling and inventory",features:[["pieces","Piece selling"],["packs","Packs and boxes"],["weight","Kilogram selling"],["sacks","Sack selling"],["value","Peso-value selling"],["meters","Meter selling"],["liters","Liter selling"],["batches","Batch and expiry tracking"],["variants","Product variants"],["barcodes","Barcode aliases and scanner"]]},
 {label:"Food and preparation",features:[["recipes","Recipe inventory and production"],["modifiers","Product modifiers and toppings"],["kitchen","Kitchen order queue"]]},
 {label:"Additional operations",features:[["services","Service-based selling"],["serials","Serial numbers and warranties"],["deposits","Container deposits and returns"]]}
] as const;
export type BusinessFeature=typeof FEATURE_GROUPS[number]["features"][number][0];
export const FEATURE_IDS:readonly BusinessFeature[]=FEATURE_GROUPS.flatMap(g=>g.features.map(f=>f[0]));
export type BusinessFeatures=readonly BusinessFeature[];
const dependencies:Partial<Record<BusinessFeature,readonly BusinessFeature[]>>={packs:["pieces"],sacks:["weight"],value:["weight"],variants:["pieces"],recipes:["pieces"],modifiers:["pieces"],kitchen:["pieces"],serials:["pieces"]};
export function validateBusinessFeatures(input:unknown):BusinessFeature[]{
 if(!Array.isArray(input)||input.some(v=>typeof v!=="string"||!FEATURE_IDS.includes(v as BusinessFeature))||new Set(input).size!==input.length)throw Error("Invalid business features.");
 const values=new Set<BusinessFeature>(input);
 if(!["pieces","weight","meters","liters"].some(v=>values.has(v as BusinessFeature)))throw Error("Keep at least one product selling method enabled.");
 for(const feature of values)for(const dep of dependencies[feature]??[])if(!values.has(dep))throw Error(feature+" requires "+dep+".");
 return FEATURE_IDS.filter(v=>values.has(v));
}
export function defaultBusinessFeatures(templateId:string):BusinessFeature[]{
 const c=getAvailableCapabilities(templateId),m=c.sellingModes,values:BusinessFeature[]=[];
 const add=(on:boolean,f:BusinessFeature)=>{if(on)values.push(f);};
 add(m.includes("PIECE"),"pieces");add(m.includes("PACK"),"packs");add(m.includes("KILO"),"weight");add(m.includes("SACK"),"sacks");add(m.includes("PESO"),"value");add(m.includes("METER"),"meters");add(m.includes("LITER"),"liters");
 add(c.batchExpiry,"batches");add(c.variants,"variants");add(c.barcode,"barcodes");add(c.recipeInventory,"recipes");add(c.modifiers,"modifiers");add(c.recipeInventory,"kitchen");add(c.services,"services");const specialized=["bakery-pastry","fashion-apparel","electronics-accessories","water-refilling","salon-barbershop"].includes(templateId);
 add(m.includes("PIECE")&&(specialized?templateId==="electronics-accessories":templateId!=="custom-business"),"serials");add(specialized?templateId==="water-refilling":templateId!=="custom-business","deposits");
 return validateBusinessFeatures(values);
}
export function toggleBusinessFeature(input:BusinessFeatures,feature:BusinessFeature,on:boolean):BusinessFeature[]{
 const next=new Set(input);
 function enable(f:BusinessFeature){next.add(f);for(const dep of dependencies[f]??[])enable(dep);}
 function disable(f:BusinessFeature){next.delete(f);for(const candidate of FEATURE_IDS)if(dependencies[candidate]?.includes(f))disable(candidate);}
 if(on)enable(feature);else disable(feature);
 return validateBusinessFeatures(FEATURE_IDS.filter(f=>next.has(f)));
}
export type EffectiveCapabilities=TemplateCapabilities&{serials:boolean;deposits:boolean;kitchen:boolean};
export function resolveBusinessCapabilities(templateId:string,selection?:BusinessFeatures):EffectiveCapabilities{
 // Validate the preset even when an explicit configuration exists.
 getAvailableCapabilities(templateId);
 const features=new Set(selection===undefined?defaultBusinessFeatures(templateId):validateBusinessFeatures(selection));
 const has=(f:BusinessFeature)=>features.has(f),stockUnits:StockUnit[]=[],sellingModes:SellingMode[]=[];
 if(has("pieces")){stockUnits.push("piece");sellingModes.push("PIECE");}
 if(has("packs"))sellingModes.push("PACK");
 if(has("weight")||has("recipes"))stockUnits.push("gram");
 if(has("weight"))sellingModes.push("KILO");if(has("sacks"))sellingModes.push("SACK");if(has("value"))sellingModes.push("PESO");
 if(has("meters")){stockUnits.push("millimeter");sellingModes.push("METER");}
 if(has("liters")||has("recipes"))stockUnits.push("milliliter");
 if(has("liters"))sellingModes.push("LITER");
 return {stockUnits,sellingModes,services:has("services"),batchExpiry:has("batches"),variants:has("variants"),modifiers:has("modifiers"),recipeInventory:has("recipes"),barcode:has("barcodes"),orderTypes:false,serials:has("serials"),deposits:has("deposits"),kitchen:has("kitchen")};
}
