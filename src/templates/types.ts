export const TEMPLATE_IDS = ["agrivet", "general-retail", "milk-tea-coffee", "restaurant-quick-service"] as const;
export type BusinessTemplateId = (typeof TEMPLATE_IDS)[number];

// Available templates expose only implemented capabilities.
export const AVAILABLE_TEMPLATE_IDS = ["general-retail","agrivet","milk-tea-coffee","restaurant-quick-service"] as const;
export type AvailableTemplateId = (typeof AVAILABLE_TEMPLATE_IDS)[number];
export function isAvailableTemplate(id: string): id is AvailableTemplateId {
  return AVAILABLE_TEMPLATE_IDS.some((available) => available === id);
}

export type PieceTemplateId=Exclude<AvailableTemplateId,"agrivet">;
export function isPieceTemplate(id:unknown):id is PieceTemplateId{return id==="general-retail"||id==="milk-tea-coffee"||id==="restaurant-quick-service";}
