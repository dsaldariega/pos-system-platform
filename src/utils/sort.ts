import type { Product, SortOption } from "@/types";

export function sortProducts(products: Product[], sort: SortOption): Product[] {
  const sorted = [...products];
  const byName = (a: Product, b: Product) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

  switch (sort) {
    case "name_asc":
      return sorted.sort(byName);
    case "name_desc":
      return sorted.sort((a, b) => byName(b, a));
    case "price_asc":
      return sorted.sort(
        (a, b) => a.price_per_kg - b.price_per_kg || byName(a, b),
      );
    case "price_desc":
      return sorted.sort(
        (a, b) => b.price_per_kg - a.price_per_kg || byName(a, b),
      );
    case "stock_desc":
      return sorted.sort((a, b) => b.stock_qty - a.stock_qty || byName(a, b));
    case "stock_asc":
      return sorted.sort((a, b) => a.stock_qty - b.stock_qty || byName(a, b));
    case "available_first":
      return sorted.sort(
        (a, b) =>
          Number(a.stock_qty <= 0) - Number(b.stock_qty <= 0) || byName(a, b),
      );
    default:
      return sorted.sort(byName);
  }
}
