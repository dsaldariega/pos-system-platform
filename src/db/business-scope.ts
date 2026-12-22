import type { SQLiteDatabase } from "expo-sqlite";

/** Reject missing, unknown or ambiguous active business IDs; no legacy fallback. */
export async function assertActiveBusiness(db: Pick<SQLiteDatabase, "getAllAsync">, businessId: string): Promise<void> {
  if (typeof businessId !== "string" || !businessId.trim()) throw new Error("Business ID is required.");
  const rows = await db.getAllAsync<{ id: string }>("SELECT id FROM business_profiles LIMIT 2");
  if (rows.length !== 1 || rows[0].id !== businessId) {
    throw new Error("Active business is unavailable or has changed.");
  }
}
