import type { CartLine, Product, SaleMode } from "../../types";
import { calculateSale, assertStockAvailable } from "../../utils/sales";

export type CartDirection = "increase" | "decrease";
export function remainingStock(cart: readonly CartLine[], product: Product): number {
  return product.stock_qty - cart.filter(line => line.product.id === product.id).reduce((sum, line) => sum + line.quantityKg, 0);
}
export function cartTotal(cart: readonly CartLine[]): number {
  return cart.reduce((sum, line) => sum + Math.round(line.lineTotal*100), 0)/100;
}
export function calculateProductSale(product: Product, mode: SaleMode, input: number) {
  return calculateSale(input, mode, product.price_per_kg, product.sack_kg, product.sack_price);
}
export function matchesCartLine(candidate: CartLine, line: CartLine): boolean {
  return candidate.product.id === line.product.id && candidate.saleMode === line.saleMode;
}
export function removeCartLine(cart: readonly CartLine[], line: CartLine): CartLine[] {
  return cart.filter(candidate => !matchesCartLine(candidate, line));
}
export function addCartLine(cart: readonly CartLine[], product: Product, mode: SaleMode, input: number): CartLine[] {
  if (mode === "PESO" && !product.allow_peso_sale) throw Error("Peso sales are disabled for this product.");
  const calc = calculateProductSale(product, mode, input);
  assertStockAvailable(calc.quantityKg, remainingStock(cart, product));
  const old = cart.find(line => line.product.id === product.id && line.saleMode === mode);
  if(old&&(old.unitPrice!==calc.unitPrice||(mode==="SACK"&&old.product.sack_kg!==product.sack_kg)))throw Error("Product pricing changed. Remove the existing cart line first.");
  const line: CartLine = {
    product,
    quantityKg: (old?.quantityKg || 0) + calc.quantityKg,
    unitPrice: calc.unitPrice,
    lineTotal: (Math.round((old?.lineTotal || 0)*100)+Math.round(calc.lineTotal*100))/100,
    saleMode: mode,
    ...(old&&!old.quoteInputs?{}:{quoteInputs:[...(old?.quoteInputs??[]),input]}),
  };
  return old ? cart.map(candidate => matchesCartLine(candidate, line) ? line : candidate) : [...cart, line];
}
export function adjustCartQuantity(cart: readonly CartLine[], line: CartLine, direction: CartDirection): CartLine[] {
  const current = cart.find(candidate => matchesCartLine(candidate, line));
  if (!current) return [...cart];
  const step = current.saleMode === "KILO" ? 0.25 : current.saleMode === "SACK" ? 1 : 10;
  const currentInput = current.saleMode === "KILO" ? current.quantityKg
    : current.saleMode === "SACK" ? current.quantityKg / current.product.sack_kg : current.lineTotal;
  const nextInput = Number((currentInput + (direction === "increase" ? step : -step)).toFixed(2));
  if (nextInput <= 0) return removeCartLine(cart, current);
  const calculation = calculateProductSale(current.product, current.saleMode, nextInput);
  const reserved = cart.filter(candidate => candidate.product.id === current.product.id && !matchesCartLine(candidate, current))
    .reduce((sum, candidate) => sum + candidate.quantityKg, 0);
  assertStockAvailable(calculation.quantityKg, current.product.stock_qty - reserved);
  return cart.map(candidate => matchesCartLine(candidate, current) ? { ...candidate, ...calculation, quoteInputs:[nextInput] } : candidate);
}
