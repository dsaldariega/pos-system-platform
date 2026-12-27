export const TEMPLATE_IDS = ["agrivet", "general-retail", "milk-tea-coffee", "restaurant-quick-service","hardware-construction","grocery-convenience","pharmacy-medical-supplies","bakery-pastry","fashion-apparel","electronics-accessories","water-refilling","salon-barbershop","custom-business"] as const;
export type BusinessTemplateId = (typeof TEMPLATE_IDS)[number];

// Available templates expose only implemented capabilities.
export const AVAILABLE_TEMPLATE_IDS = ["general-retail","agrivet","milk-tea-coffee","restaurant-quick-service","hardware-construction","grocery-convenience","pharmacy-medical-supplies","bakery-pastry","fashion-apparel","electronics-accessories","water-refilling","salon-barbershop","custom-business"] as const;
export type AvailableTemplateId = (typeof AVAILABLE_TEMPLATE_IDS)[number];
export function isAvailableTemplate(id: string): id is AvailableTemplateId {
  return AVAILABLE_TEMPLATE_IDS.some((available) => available === id);
}

export type PieceTemplateId=Exclude<AvailableTemplateId,"agrivet">;
export function isPieceTemplate(id:unknown):id is PieceTemplateId{return typeof id==="string"&&id!=="agrivet"&&isAvailableTemplate(id);}
