import * as SQLite from "expo-sqlite";
import { PLATFORM_IDENTITY } from "../platform/identity";
import { migrateDatabase } from "./migrations";

let initialization: Promise<SQLite.SQLiteDatabase> | null = null;

async function initialize(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(PLATFORM_IDENTITY.legacyDatabaseName);
  try {
    await db.execAsync("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");
    await migrateDatabase(db, async () => {
      const main = (await db.getAllAsync<{ name: string; file: string }>("PRAGMA database_list")).find(row => row.name === "main");
      if (!main?.file) throw new Error("Cannot locate database for recovery snapshot.");
      // VACUUM INTO produces a consistent standalone SQLite copy, including committed WAL data.
      const snapshot = main.file + ".pre-unipos-migration-" + Date.now() + ".sqlite";
      await db.runAsync("VACUUM INTO ?", [snapshot]);
    });
    return db;
  } catch (error) {
    try { await db.closeAsync(); } catch { /* Preserve the initialization error. */ }
    throw error;
  }
}

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!initialization) initialization = initialize();
  const pending = initialization;
  try {
    return await pending;
  } catch (error) {
    if (initialization === pending) initialization = null;
    throw error;
  }
}
