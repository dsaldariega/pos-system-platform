import type { Product } from "../types/product";
export type NewProduct = Omit<Product, "id" | "created_at" | "updated_at">;
export function validateAgriVetProduct(p: NewProduct): void {
  if (!p.name.trim() || !p.sku.trim() || !p.category.trim() || p.category.trim().toLowerCase() === "all") throw new Error("SKU, product name and a valid category are required.");
  for (const value of [p.price_per_kg,p.sack_price,p.stock_qty,p.low_stock_threshold]) {
    if (!Number.isFinite(value) || value < 0) throw new Error("Prices and stock must be non-negative numbers.");
  }
  if (!Number.isFinite(p.sack_kg) || p.sack_kg <= 0) throw new Error("Sack size must be greater than zero.");
  if (![0,1].includes(p.allow_peso_sale)) throw new Error("Invalid peso selling flag.");
  if (p.expiry_date) {
    const date = new Date(p.expiry_date + "T00:00:00Z");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.expiry_date) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== p.expiry_date) throw new Error("Expiry must be a valid YYYY-MM-DD date.");
  }
}
