export const TEMPLATE_IDS = ["agrivet", "general-retail", "milk-tea-coffee", "restaurant-quick-service"] as const;
export type BusinessTemplateId = (typeof TEMPLATE_IDS)[number];

// Future template IDs are reserved, not selectable.
export const AVAILABLE_TEMPLATE_IDS = ["agrivet","general-retail"] as const;
export type AvailableTemplateId = (typeof AVAILABLE_TEMPLATE_IDS)[number];
export function isAvailableTemplate(id: string): id is AvailableTemplateId {
  return AVAILABLE_TEMPLATE_IDS.some((available) => available === id);
}
