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
  capabilities: { weightInventory: boolean; sackPricing: boolean; pesoSelling: boolean; batchExpiry: boolean };
}
export const AGRIVET_TEMPLATE: OperationalTemplate = {
  id: "agrivet", name: "AgriVet & Feed Supply", description: "Kilo, sack and peso-value sales.",
  status: "available", version: 1,
  defaultCategories: ["Cat Food", "Dog Food", "Chicken Feeds"],
  saleModes: ["KILO", "SACK", "PESO"],
  layouts: ["product-grid", "compact-list"],
  capabilities: { weightInventory: true, sackPricing: true, pesoSelling: true, batchExpiry: true },
};
export const TEMPLATE_REGISTRY: readonly TemplateDescriptor[] = [
  AGRIVET_TEMPLATE,
  { id: "general-retail", name: "General Retail", description: "Piece-based retail products.", status: "coming-soon" },
  { id: "milk-tea-coffee", name: "Milk Tea & Coffee", description: "Sizes, variants and add-ons.", status: "coming-soon" },
  { id: "restaurant-quick-service", name: "Restaurant & Quick Service", description: "Meals and modifiers.", status: "coming-soon" },
];
export function getOperationalTemplate(id: BusinessTemplateId): OperationalTemplate {
  if (id !== AGRIVET_TEMPLATE.id) throw new Error("Business template is not available.");
  return AGRIVET_TEMPLATE;
}
