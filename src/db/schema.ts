import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["ADMIN", "STAFF_GUDANG", "VIEWER"] })
    .notNull()
    .default("VIEWER"),
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").notNull(),
});

export const warehouses = sqliteTable("warehouses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  address: text("address").notNull().default(""),
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").notNull(),
});

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  createdAt: text("created_at").notNull(),
});

export const units = sqliteTable("units", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  symbol: text("symbol").notNull(),
  createdAt: text("created_at").notNull(),
});

export const suppliers = sqliteTable("suppliers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  contactName: text("contact_name").notNull(),
  phone: text("phone").notNull(),
  address: text("address").notNull().default(""),
  createdAt: text("created_at").notNull(),
});

export const products = sqliteTable("products", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sku: text("sku").notNull().unique(),
  name: text("name").notNull(),
  categoryId: integer("category_id")
    .notNull()
    .references(() => categories.id, { onDelete: "restrict" }),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id, { onDelete: "restrict" }),
  rackLocation: text("rack_location").notNull().default("A-01"),
  minStock: integer("min_stock").notNull().default(10),
  buyPrice: integer("buy_price").notNull().default(0),
  sellPrice: integer("sell_price").notNull().default(0),
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").notNull(),
});

export const stockLevels = sqliteTable(
  "stock_levels",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    warehouseId: integer("warehouse_id")
      .notNull()
      .references(() => warehouses.id, { onDelete: "cascade" }),
    qty: integer("qty").notNull().default(0),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("stock_level_product_warehouse_idx").on(
      table.productId,
      table.warehouseId
    ),
  ]
);

export const stockMovements = sqliteTable("stock_movements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type", { enum: ["IN", "OUT", "ADJUSTMENT"] }).notNull(),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  warehouseId: integer("warehouse_id")
    .notNull()
    .references(() => warehouses.id, { onDelete: "cascade" }),
  qty: integer("qty").notNull(), // positif untuk IN & OUT, bertanda (+/-) untuk ADJUSTMENT
  referenceNo: text("reference_no").notNull(),
  reason: text("reason").notNull().default(""),
  notes: text("notes").notNull().default(""),
  supplierId: integer("supplier_id").references(() => suppliers.id, {
    onDelete: "set null",
  }),
  createdById: integer("created_by_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  createdAt: text("created_at").notNull(),
});

export const stockOpnames = sqliteTable("stock_opnames", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  opnameNo: text("opname_no").notNull().unique(),
  warehouseId: integer("warehouse_id")
    .notNull()
    .references(() => warehouses.id, { onDelete: "cascade" }),
  notes: text("notes").notNull().default(""),
  createdById: integer("created_by_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  createdAt: text("created_at").notNull(),
});

export const stockOpnameItems = sqliteTable("stock_opname_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  opnameId: integer("opname_id")
    .notNull()
    .references(() => stockOpnames.id, { onDelete: "cascade" }),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  systemQty: integer("system_qty").notNull(),
  physicalQty: integer("physical_qty").notNull(),
  diffQty: integer("diff_qty").notNull(),
});

export type UserRole = "ADMIN" | "STAFF_GUDANG" | "VIEWER";
export type MovementType = "IN" | "OUT" | "ADJUSTMENT";
export type User = typeof users.$inferSelect;
export type Warehouse = typeof warehouses.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Unit = typeof units.$inferSelect;
export type Supplier = typeof suppliers.$inferSelect;
export type Product = typeof products.$inferSelect;
export type StockLevel = typeof stockLevels.$inferSelect;
export type StockMovement = typeof stockMovements.$inferSelect;
export type StockOpname = typeof stockOpnames.$inferSelect;
export type StockOpnameItem = typeof stockOpnameItems.$inferSelect;
