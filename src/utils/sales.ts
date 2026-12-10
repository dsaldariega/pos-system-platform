import type { SaleMode } from "@/types";
export const DEFAULT_SACK_KG = 50;
export interface SaleCalculation {
  quantityKg: number;
  lineTotal: number;
  unitPrice: number;
}
export function calculateKg(
  input: number,
  mode: SaleMode,
  pricePerKg: number,
  sackKg = DEFAULT_SACK_KG,
): number {
  if (!Number.isFinite(input) || input <= 0)
    throw new Error("Quantity must be greater than zero.");
  let result: number;
  if (mode === "KILO") result = input;
  else if (mode === "SACK") {
    if (!Number.isFinite(sackKg) || sackKg <= 0)
      throw new Error("Set a valid sack size.");
    result = Number((input * sackKg).toFixed(3));
  } else {
    if (!Number.isFinite(pricePerKg) || pricePerKg <= 0)
      throw new Error("Set a valid price per kilo before using Peso mode.");
    result = Number((input / pricePerKg).toFixed(3));
  }
  if (!Number.isFinite(result) || result <= 0)
    throw new Error("Quantity is outside the supported range.");
  return result;
}
export function calculateSale(
  input: number,
  mode: SaleMode,
  pricePerKg: number,
  sackKg = DEFAULT_SACK_KG,
  sackPrice?: number,
): SaleCalculation {
  const quantityKg = calculateKg(input, mode, pricePerKg, sackKg);
  const unitPrice =
    mode === "SACK" ? (sackPrice ?? pricePerKg * sackKg) : pricePerKg;
  const lineTotal = Number(
    (mode === "PESO"
      ? input
      : mode === "SACK"
        ? input * unitPrice
        : input * pricePerKg
    ).toFixed(2),
  );
  if (
    !Number.isFinite(unitPrice) ||
    unitPrice < 0 ||
    !Number.isFinite(lineTotal) ||
    lineTotal <= 0
  )
    throw new Error("Sale price is invalid.");
  return { quantityKg, lineTotal, unitPrice };
}
export function assertStockAvailable(
  requestedKg: number,
  remainingKg: number,
): void {
  if (!Number.isFinite(requestedKg) || requestedKg <= 0)
    throw new Error("Requested quantity must be greater than zero.");
  if (
    !Number.isFinite(remainingKg) ||
    remainingKg < 0 ||
    requestedKg > remainingKg + 1e-8
  )
    throw new Error(
      "Requested quantity exceeds the remaining stock for this order.",
    );
}
