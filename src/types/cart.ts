import type { Product } from "./product";
export type SaleMode = "KILO" | "SACK" | "PESO";
export interface CartLine {
  product: Product;
  quantityKg: number;
  unitPrice: number;
  lineTotal: number;
  saleMode: SaleMode;
}
