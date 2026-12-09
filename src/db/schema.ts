import {
  sqliteTable,
  text,
  integer,
  real,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const warehouses = sqliteTable("warehouses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  location: text("location").notNull(),
  manager: text("manager").notNull(),
  capacity: integer("capacity").notNull(),
  zones: integer("zones").notNull().default(6),
  status: text("status", { enum: ["active", "maintenance"] })
    .notNull()
    .default("active"),
  createdAt: text("created_at").notNull(),
});

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["admin", "staff"] })
    .notNull()
    .default("staff"),
  warehouseId: integer("warehouse_id").references(() => warehouses.id, {
    onDelete: "set null",
  }),
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").notNull(),
});

export const suppliers = sqliteTable("suppliers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  contactPerson: text("contact_person").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  leadTimeDays: integer("lead_time_days").notNull().default(5),
  status: text("status", { enum: ["active", "inactive"] })
    .notNull()
    .default("active"),
  createdAt: text("created_at").notNull(),
});

export const products = sqliteTable("products", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sku: text("sku").notNull().unique(),
  barcode: text("barcode").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  unit: text("unit").notNull().default("pcs"),
  costPrice: real("cost_price").notNull(),
  retailPrice: real("retail_price").notNull(),
  reorderPoint: integer("reorder_point").notNull().default(50),
  supplierId: integer("supplier_id").references(() => suppliers.id, {
    onDelete: "set null",
  }),
  aisleLocation: text("aisle_location").notNull().default("A-01"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const warehouseStock = sqliteTable(
  "warehouse_stock",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    warehouseId: integer("warehouse_id")
      .notNull()
      .references(() => warehouses.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull().default(0),
    rackCode: text("rack_code").notNull().default("A-01"),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("warehouse_product_unique").on(
      table.warehouseId,
      table.productId
    ),
  ]
);

export const stockMovements = sqliteTable("stock_movements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  referenceNo: text("reference_no").notNull(),
  type: text("type", {
    enum: ["inbound", "outbound", "transfer", "adjustment"],
  }).notNull(),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  fromWarehouseId: integer("from_warehouse_id").references(
    () => warehouses.id,
    { onDelete: "set null" }
  ),
  toWarehouseId: integer("to_warehouse_id").references(() => warehouses.id, {
    onDelete: "set null",
  }),
  quantity: integer("quantity").notNull(),
  unitCost: real("unit_cost").notNull().default(0),
  notes: text("notes").notNull().default(""),
  performedBy: text("performed_by").notNull(),
  createdAt: text("created_at").notNull(),
});

export const purchaseOrders = sqliteTable("purchase_orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  poNumber: text("po_number").notNull().unique(),
  supplierId: integer("supplier_id")
    .notNull()
    .references(() => suppliers.id, { onDelete: "cascade" }),
  warehouseId: integer("warehouse_id")
    .notNull()
    .references(() => warehouses.id, { onDelete: "cascade" }),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  quantity: integer("quantity").notNull(),
  totalCost: real("total_cost").notNull(),
  status: text("status", {
    enum: ["pending", "in_transit", "received", "cancelled"],
  })
    .notNull()
    .default("pending"),
  expectedDate: text("expected_date").notNull(),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull(),
});

export type User = typeof users.$inferSelect;
export type Warehouse = typeof warehouses.$inferSelect;
export type Supplier = typeof suppliers.$inferSelect;
export type Product = typeof products.$inferSelect;
export type WarehouseStock = typeof warehouseStock.$inferSelect;
export type StockMovement = typeof stockMovements.$inferSelect;
export type PurchaseOrder = typeof purchaseOrders.$inferSelect;
