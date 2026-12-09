import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";
import { seedDatabaseIfEmpty } from "./seed";

export type DbMode = "turso" | "local-sqlite" | "vercel-tmp-sqlite";
export type AppDatabase = LibSQLDatabase<typeof schema>;

export interface DbInfo {
  mode: DbMode;
  label: string;
  persistent: boolean;
  urlDisplay: string;
}

export const CREATE_TABLES_SQL = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'VIEWER',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS warehouses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS units (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    symbol TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS suppliers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    contact_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    unit_id INTEGER NOT NULL REFERENCES units(id) ON DELETE RESTRICT,
    rack_location TEXT NOT NULL DEFAULT 'A-01',
    min_stock INTEGER NOT NULL DEFAULT 10,
    buy_price INTEGER NOT NULL DEFAULT 0,
    sell_price INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS stock_levels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    qty INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS stock_level_product_warehouse_idx ON stock_levels(product_id, warehouse_id)`,
  `CREATE TABLE IF NOT EXISTS stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    qty INTEGER NOT NULL,
    reference_no TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
    created_by_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS stock_opnames (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    opname_no TEXT NOT NULL UNIQUE,
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    notes TEXT NOT NULL DEFAULT '',
    created_by_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS stock_opname_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    opname_id INTEGER NOT NULL REFERENCES stock_opnames(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    system_qty INTEGER NOT NULL,
    physical_qty INTEGER NOT NULL,
    diff_qty INTEGER NOT NULL
  )`,
];

function resolveDbConfig(): {
  url: string;
  authToken?: string;
  info: DbInfo;
} {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (tursoUrl) {
    return {
      url: tursoUrl,
      authToken: tursoToken || undefined,
      info: {
        mode: "turso",
        label: "Turso Cloud SQLite (libSQL)",
        persistent: true,
        urlDisplay: tursoUrl.replace(/\/\/([^@]+@)?/, "//"),
      },
    };
  }

  if (process.env.VERCEL === "1") {
    return {
      url: "file:/tmp/modern-storage-v2.db",
      info: {
        mode: "vercel-tmp-sqlite",
        label: "SQLite Sementara Vercel (/tmp)",
        persistent: false,
        urlDisplay: "file:/tmp/modern-storage-v2.db",
      },
    };
  }

  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = path.join(dataDir, "modern-storage.db");

  return {
    url: `file:${dbPath}`,
    info: {
      mode: "local-sqlite",
      label: "Database SQLite Lokal",
      persistent: true,
      urlDisplay: "file:./data/modern-storage.db",
    },
  };
}

let _client: Client | null = null;
let _db: AppDatabase | null = null;
let _info: DbInfo | null = null;
let _initPromise: Promise<void> | null = null;

function getClient(): Client {
  if (!_client) {
    const cfg = resolveDbConfig();
    _info = cfg.info;
    _client = createClient({
      url: cfg.url,
      authToken: cfg.authToken,
    });
  }
  return _client;
}

export function getDbInfo(): DbInfo {
  if (!_info) {
    getClient();
  }
  return _info!;
}

export async function applySchema(client: Client): Promise<void> {
  await client.execute("PRAGMA foreign_keys = ON");
  for (const sql of CREATE_TABLES_SQL) {
    await client.execute(sql);
  }
}

async function initializeDatabase(): Promise<void> {
  const client = getClient();
  await applySchema(client);
  const db = drizzle(client, { schema });
  _db = db;
  await seedDatabaseIfEmpty(db);
}

export async function getDb(): Promise<AppDatabase> {
  if (!_initPromise) {
    _initPromise = initializeDatabase().catch((err) => {
      _initPromise = null;
      throw err;
    });
  }
  await _initPromise;
  if (!_db) {
    _db = drizzle(getClient(), { schema });
  }
  return _db;
}

export async function createIsolatedTestDb(): Promise<{
  db: AppDatabase;
  client: Client;
  cleanup: () => void;
}> {
  const filePath = path.join(
    os.tmpdir(),
    `modern-storage-test-${crypto.randomBytes(6).toString("hex")}.db`
  );
  const client = createClient({ url: `file:${filePath}` });
  await applySchema(client);
  const db = drizzle(client, { schema });
  return {
    db,
    client,
    cleanup: () => {
      client.close();
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        if (fs.existsSync(`${filePath}-wal`)) fs.unlinkSync(`${filePath}-wal`);
        if (fs.existsSync(`${filePath}-shm`)) fs.unlinkSync(`${filePath}-shm`);
      } catch {
        // ignore cleanup lock on Windows
      }
    },
  };
}
