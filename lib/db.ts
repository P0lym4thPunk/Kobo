import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
const file = path.resolve(process.env.DATABASE_PATH ?? "./data/app.sqlite");
fs.mkdirSync(path.dirname(file), { recursive: true });
const raw = new DatabaseSync(file);
type DatabaseWithHelpers = DatabaseSync & { pragma: (sql: string) => void; transaction: <T>(callback: () => T) => () => T };
// Preserve the existing synchronous database call shape with Node's built-in SQLite.
export const db = Object.assign(raw, {
  pragma(sql: string) { raw.exec("PRAGMA " + sql); },
  transaction<T>(callback: () => T) {
    return () => {
      raw.exec("BEGIN IMMEDIATE");
      try { const result = callback(); raw.exec("COMMIT"); return result; }
      catch (error) { raw.exec("ROLLBACK"); throw error; }
    };
  },
}) as DatabaseWithHelpers;
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("synchronous = FULL");
db.exec([
"CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);",
"CREATE TABLE IF NOT EXISTS inventory (id INTEGER PRIMARY KEY, sku TEXT NOT NULL, code TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'available', sold_at TEXT, sold_to TEXT);",
"CREATE TABLE IF NOT EXISTS transactions (id INTEGER PRIMARY KEY, signature TEXT NOT NULL UNIQUE, agent_id TEXT NOT NULL, sku TEXT NOT NULL, request_id TEXT NOT NULL UNIQUE, amount_minor INTEGER NOT NULL, mint TEXT NOT NULL, recipient TEXT NOT NULL, payer TEXT NOT NULL, code TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL);",
"CREATE TABLE IF NOT EXISTS calls (id INTEGER PRIMARY KEY, agent_id TEXT NOT NULL, sku TEXT NOT NULL, outcome TEXT NOT NULL, created_at TEXT NOT NULL);"
].join(String.fromCharCode(10)));
export function seedInventory() {
 const rows = require("../data/sample-codes.json") as Record<string, string[]>;
 const { PRODUCTS } = require("../config/pricing") as typeof import("../config/pricing");
 const insert = db.prepare("INSERT OR IGNORE INTO inventory(sku,code) VALUES (?,?)");
 const tx = db.transaction(() => { for (const p of PRODUCTS) for (const code of rows[p.inventoryKey] ?? []) insert.run(p.sku, code); });
 tx();
}

