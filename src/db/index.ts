import fs from "fs";
import path from "path";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";
import { seedDatabaseIfEmpty } from "./seed";

export type DbMode = "turso" | "local-sqlite" | "vercel-tmp-sqlite";

export interface DbInfo {
  mode: DbMode;
  label: string;
  persistent: boolean;
  urlDisplay: string;
}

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
      url: "file:/tmp/modern-storage.db",
      info: {
        mode: "vercel-tmp-sqlite",
        label: "Vercel Ephemeral SQLite (/tmp)",
        persistent: false,
        urlDisplay: "file:/tmp/modern-storage.db",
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
      label: "Local SQLite Database",
      persistent: true,
      urlDisplay: "file:./data/modern-storage.db",
    },
  };
}

let _client: Client | null = null;
let _db: LibSQLDatabase<typeof schema> | null = null;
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

const CREATE_TABLES_SQL = [
  `CREATE TABLE IF NOT EXISTS warehouses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    manager TEXT NOT NULL,
    capacity INTEGER NOT NULL,
    zones INTEGER NOT NULL DEFAULT 6,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'staff',
    warehouse_id INTEGER REFERENCES warehouses(id) ON DELETE SET NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS suppliers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    contact_person TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    lead_time_days INTEGER NOT NULL DEFAULT 5,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sku TEXT NOT NULL UNIQUE,
    barcode TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    unit TEXT NOT NULL DEFAULT 'pcs',
    cost_price REAL NOT NULL,
    retail_price REAL NOT NULL,
    reorder_point INTEGER NOT NULL DEFAULT 50,
    supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
    aisle_location TEXT NOT NULL DEFAULT 'A-01',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS warehouse_stock (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL DEFAULT 0,
    rack_code TEXT NOT NULL DEFAULT 'A-01',
    updated_at TEXT NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS warehouse_product_unique ON warehouse_stock(warehouse_id, product_id)`,
  `CREATE TABLE IF NOT EXISTS stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference_no TEXT NOT NULL,
    type TEXT NOT NULL,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    from_warehouse_id INTEGER REFERENCES warehouses(id) ON DELETE SET NULL,
    to_warehouse_id INTEGER REFERENCES warehouses(id) ON DELETE SET NULL,
    quantity INTEGER NOT NULL,
    unit_cost REAL NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    performed_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS purchase_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    po_number TEXT NOT NULL UNIQUE,
    supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL,
    total_cost REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    expected_date TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
];

async function initializeDatabase(): Promise<void> {
  const client = getClient();
  for (const statement of CREATE_TABLES_SQL) {
    await client.execute(statement);
  }
  const db = drizzle(client, { schema });
  _db = db;
  await seedDatabaseIfEmpty(db);
}

export async function getDb(): Promise<LibSQLDatabase<typeof schema>> {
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

export async function resetDemoDatabase(): Promise<void> {
  const client = getClient();
  await client.execute("DELETE FROM purchase_orders");
  await client.execute("DELETE FROM stock_movements");
  await client.execute("DELETE FROM warehouse_stock");
  await client.execute("DELETE FROM products");
  await client.execute("DELETE FROM suppliers");
  await client.execute("DELETE FROM users");
  await client.execute("DELETE FROM warehouses");
  const db = drizzle(client, { schema });
  _db = db;
  await seedDatabaseIfEmpty(db);
}
