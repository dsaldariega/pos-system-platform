import type { CartLine } from "../../types";

export type CheckoutResult =
  | { status: "success"; invoice: string }
  | { status: "error"; error: unknown }
  | { status: "busy" };

export type PersistSale = (businessId: string, lines: CartLine[], tender: number) => Promise<string>;

/** Persistence remains atomic inside the business-scoped repository. */
export function createCheckoutCoordinator(persist: PersistSale) {
  let locked = false;
  return async (businessId: string, lines: CartLine[], tender: number): Promise<CheckoutResult> => {
    if (locked) return { status: "busy" };
    locked = true;
    try {
      return { status: "success", invoice: await persist(businessId, lines, tender) };
    } catch (error) {
      return { status: "error", error };
    } finally {
      locked = false;
    }
  };
}
