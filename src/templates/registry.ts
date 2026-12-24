import {getCapabilityProfile,type TemplateCapabilities,type Engine} from "./capabilities";
import {RETAIL_DEFAULT_CATEGORIES} from "./retail-product";
import type { BusinessTemplateId, AvailableTemplateId } from "./types";
import type { SaleMode } from "../types/cart";
import type { PosLayoutId } from "../layouts/types";

export interface TemplateDescriptor {
  id: BusinessTemplateId;
  name: string;
  description: string;
  status: "available" | "coming-soon";
}
export interface OperationalTemplate extends TemplateDescriptor {
  id: AvailableTemplateId;
  status: "available";
  version: number;
  defaultCategories: readonly string[];
  saleModes: readonly SaleMode[];
  layouts: readonly PosLayoutId[];
  capabilities: TemplateCapabilities & { weightInventory: boolean; sackPricing: boolean; pesoSelling: boolean };
  engine: Engine;
  plannedCapabilities: TemplateCapabilities;
}
function operationalCapabilities(id:AvailableTemplateId){
 const p=getCapabilityProfile(id);if(!p.engine)throw Error("Template is not operational.");
 return {engine:p.engine,plannedCapabilities:p.planned,capabilities:{...p.available,weightInventory:p.available.stockUnits.includes("gram"),sackPricing:p.available.sellingModes.includes("SACK"),pesoSelling:p.available.sellingModes.includes("PESO")}};
}
export const AGRIVET_TEMPLATE: OperationalTemplate = {
  id: "agrivet", name: "AgriVet & Feed Supply", description: "Kilo, sack and peso-value sales.",
  status: "available", version: 1,
  defaultCategories: ["Cat Food", "Dog Food", "Chicken Feeds"],
  saleModes: ["KILO", "SACK", "PESO"],
  layouts: ["product-grid", "compact-list"],
  ...operationalCapabilities("agrivet"),
};
export const RETAIL_TEMPLATE:OperationalTemplate={id:"general-retail",name:"General Template",description:"Flexible everyday POS for shops and small businesses. Sell pieces, packs or boxes.",status:"available",version:1,defaultCategories:RETAIL_DEFAULT_CATEGORIES,saleModes:[],layouts:["product-grid","compact-list"],...operationalCapabilities("general-retail")};
export const TEMPLATE_REGISTRY: readonly TemplateDescriptor[] = [
  RETAIL_TEMPLATE,
  AGRIVET_TEMPLATE,
  { id: "milk-tea-coffee", name: "Milk Tea & Coffee", description: "Sizes, variants and add-ons.", status: "coming-soon" },
  { id: "restaurant-quick-service", name: "Restaurant & Quick Service", description: "Meals and modifiers.", status: "coming-soon" },
];
export function getOperationalTemplate(id: BusinessTemplateId): OperationalTemplate {
  if(id===RETAIL_TEMPLATE.id)return RETAIL_TEMPLATE;
  if (id !== AGRIVET_TEMPLATE.id) throw new Error("Business template is not available.");
  return AGRIVET_TEMPLATE;
}
