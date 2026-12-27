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
export const MILK_TEA_TEMPLATE:OperationalTemplate={id:"milk-tea-coffee",name:"Milk Tea & Coffee",description:"Drinks, sizes, snacks, batch recipe production and configurable checkout add-ons.",status:"available",version:1,defaultCategories:["Milk Tea","Coffee","Fruit Tea","Non-coffee","Snacks"],saleModes:[],layouts:["product-grid","compact-list"],...operationalCapabilities("milk-tea-coffee")};
export const RESTAURANT_TEMPLATE:OperationalTemplate={id:"restaurant-quick-service",name:"Restaurant & Quick Service",description:"Counter-service menu POS with batch recipe production and configurable add-ons. Paid kitchen tickets are supported; order types are planned.",status:"available",version:1,defaultCategories:["Meals","Sides","Snacks","Drinks","Desserts"],saleModes:[],layouts:["product-grid","compact-list"],...operationalCapabilities("restaurant-quick-service")};
export const HARDWARE_TEMPLATE:OperationalTemplate={id:"hardware-construction",name:"Hardware & Construction Supplies",description:"Sell tools, materials and supplies by piece, pack, kilogram, sack, meter or liter, with delivery services.",status:"available",version:1,defaultCategories:["Tools","Fasteners","Building Materials","Electrical","Plumbing","Paint & Finishes","Safety Equipment","Services"],saleModes:["KILO","SACK"],layouts:["product-grid","compact-list"],...operationalCapabilities("hardware-construction")};
export const GROCERY_TEMPLATE:OperationalTemplate={id:"grocery-convenience",name:"Grocery & Convenience Store",description:"Everyday goods with piece and pack selling, barcode aliases, stock batches and expiry monitoring.",status:"available",version:1,defaultCategories:["Pantry","Beverages","Snacks","Canned Goods","Household","Personal Care","Frozen Goods","Other Goods"],saleModes:[],layouts:["product-grid","compact-list"],...operationalCapabilities("grocery-convenience")};
export const MEDICAL_TEMPLATE:OperationalTemplate={id:"pharmacy-medical-supplies",name:"Pharmacy & Medical Supplies",description:"Retail medical supplies and non-prescription goods with batches and expiry. No prescription dispensing or patient records.",status:"available",version:1,defaultCategories:["First Aid","Medical Devices","Protective Equipment","Hygiene","Mobility Aids","Wellness Supplies","Clinical Consumables","Other Supplies"],saleModes:[],layouts:["product-grid","compact-list"],...operationalCapabilities("pharmacy-medical-supplies")};
export const BAKERY_TEMPLATE:OperationalTemplate={id:"bakery-pastry",name:"Bakery & Pastry Shop",description:"Baked goods, ingredients, recipe production, batch expiry and stock wastage adjustments.",status:"available",version:1,defaultCategories:["Bread","Pastries","Cakes","Cookies","Savory Bakes","Desserts","Beverages","Packaged Goods"],saleModes:[],layouts:["product-grid","compact-list"],...operationalCapabilities("bakery-pastry")};
export const FASHION_TEMPLATE:OperationalTemplate={id:"fashion-apparel",name:"Fashion & Apparel",description:"Clothing and accessories with size and color variants, barcodes and returns.",status:"available",version:1,defaultCategories:["Tops","Bottoms","Dresses","Outerwear","Footwear","Bags","Accessories","Other Apparel"],saleModes:[],layouts:["product-grid","compact-list"],...operationalCapabilities("fashion-apparel")};
export const ELECTRONICS_TEMPLATE:OperationalTemplate={id:"electronics-accessories",name:"Electronics & Mobile Accessories",description:"Devices and accessories with individual serial tracking, warranties and service selling.",status:"available",version:1,defaultCategories:["Phones","Audio","Chargers","Cables","Cases","Computing","Accessories","Services"],saleModes:[],layouts:["product-grid","compact-list"],...operationalCapabilities("electronics-accessories")};
export const WATER_TEMPLATE:OperationalTemplate={id:"water-refilling",name:"Water Refilling Station",description:"Piece and liter sales, delivery services and refundable container deposits.",status:"available",version:1,defaultCategories:["Water Refills","Bottled Water","Containers","Dispensers","Filters","Accessories","Cleaning Supplies","Services"],saleModes:[],layouts:["product-grid","compact-list"],...operationalCapabilities("water-refilling")};
export const SALON_TEMPLATE:OperationalTemplate={id:"salon-barbershop",name:"Salon & Barbershop",description:"Hair and grooming services alongside retail haircare and beauty products.",status:"available",version:1,defaultCategories:["Haircuts","Hair Color","Hair Treatments","Grooming","Haircare","Styling","Tools","Accessories"],saleModes:[],layouts:["product-grid","compact-list"],...operationalCapabilities("salon-barbershop")};
export const CUSTOM_TEMPLATE:OperationalTemplate={id:"custom-business",name:"Custom Business",description:"Start with basic retail and choose the capabilities your business needs.",status:"available",version:1,defaultCategories:["Products","Other"],saleModes:[],layouts:["product-grid","compact-list"],...operationalCapabilities("custom-business")};
export const TEMPLATE_REGISTRY: readonly TemplateDescriptor[] = [
  RETAIL_TEMPLATE,
  AGRIVET_TEMPLATE,
  MILK_TEA_TEMPLATE,
  RESTAURANT_TEMPLATE,
  HARDWARE_TEMPLATE,
  GROCERY_TEMPLATE,
  MEDICAL_TEMPLATE,
  BAKERY_TEMPLATE,
  FASHION_TEMPLATE,
  ELECTRONICS_TEMPLATE,
  WATER_TEMPLATE,
  SALON_TEMPLATE,
  CUSTOM_TEMPLATE,
];
export function getOperationalTemplate(id: BusinessTemplateId): OperationalTemplate {
  if(id===RETAIL_TEMPLATE.id)return RETAIL_TEMPLATE;
  if(id===MILK_TEA_TEMPLATE.id)return MILK_TEA_TEMPLATE;
  if(id===RESTAURANT_TEMPLATE.id)return RESTAURANT_TEMPLATE;
  if(id===HARDWARE_TEMPLATE.id)return HARDWARE_TEMPLATE;
  if(id===GROCERY_TEMPLATE.id)return GROCERY_TEMPLATE;
  if(id===MEDICAL_TEMPLATE.id)return MEDICAL_TEMPLATE;
  if(id===BAKERY_TEMPLATE.id)return BAKERY_TEMPLATE;
  if(id===FASHION_TEMPLATE.id)return FASHION_TEMPLATE;
  if(id===ELECTRONICS_TEMPLATE.id)return ELECTRONICS_TEMPLATE;
  if(id===WATER_TEMPLATE.id)return WATER_TEMPLATE;
  if(id===SALON_TEMPLATE.id)return SALON_TEMPLATE;
  if(id===CUSTOM_TEMPLATE.id)return CUSTOM_TEMPLATE;
  if (id !== AGRIVET_TEMPLATE.id) throw new Error("Business template is not available.");
  return AGRIVET_TEMPLATE;
}
