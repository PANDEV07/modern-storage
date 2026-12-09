import { count } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";
import { hashPassword } from "@/lib/auth";

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function seedDatabaseIfEmpty(
  db: LibSQLDatabase<typeof schema>
): Promise<void> {
  const [{ value: userCount }] = await db
    .select({ value: count() })
    .from(schema.users);

  if (userCount > 0) return;

  const now = new Date().toISOString();

  // 1. Seed Warehouses
  const insertedWarehouses = await db
    .insert(schema.warehouses)
    .values([
      {
        code: "WH-CEN-01",
        name: "Central Distribution Hub",
        location: "West Metro Logistics Park, Bldg 4",
        manager: "Sarah Jenkins",
        capacity: 15000,
        zones: 12,
        status: "active",
        createdAt: daysAgo(120),
      },
      {
        code: "WH-EST-02",
        name: "East Retail Fulfillment DC",
        location: "Eastgate Commerce District, Unit 18",
        manager: "Marcus Chen",
        capacity: 10000,
        zones: 8,
        status: "active",
        createdAt: daysAgo(95),
      },
      {
        code: "WH-NTH-03",
        name: "North Express Depot",
        location: "Northpoint Industrial Ave, Suite B",
        manager: "Elena Rostova",
        capacity: 6500,
        zones: 6,
        status: "active",
        createdAt: daysAgo(60),
      },
      {
        code: "WH-STH-04",
        name: "South Cold-Chain Reserve",
        location: "Harbor Freight Zone 2, Dock 9",
        manager: "David Kim",
        capacity: 4500,
        zones: 4,
        status: "maintenance",
        createdAt: daysAgo(45),
      },
    ])
    .returning();

  const [whCentral, whEast, whNorth, whSouth] = insertedWarehouses;

  // 2. Seed Users (Admin & Staff)
  await db.insert(schema.users).values([
    {
      name: "Alex Morgan",
      email: "admin@modernstorage.io",
      passwordHash: hashPassword("admin123"),
      role: "admin",
      warehouseId: whCentral.id,
      isActive: 1,
      createdAt: daysAgo(120),
    },
    {
      name: "Jordan Lee",
      email: "staff@modernstorage.io",
      passwordHash: hashPassword("staff123"),
      role: "staff",
      warehouseId: whEast.id,
      isActive: 1,
      createdAt: daysAgo(90),
    },
    {
      name: "Priya Patel",
      email: "priya.patel@modernstorage.io",
      passwordHash: hashPassword("staff123"),
      role: "staff",
      warehouseId: whNorth.id,
      isActive: 1,
      createdAt: daysAgo(50),
    },
  ]);

  // 3. Seed Suppliers
  const insertedSuppliers = await db
    .insert(schema.suppliers)
    .values([
      {
        code: "SUP-001",
        name: "Apex Consumer Electronics",
        contactPerson: "Daniel Wu",
        email: "orders@apexelectronics.com",
        phone: "+1 (415) 555-0192",
        leadTimeDays: 4,
        status: "active",
        createdAt: daysAgo(110),
      },
      {
        code: "SUP-002",
        name: "Nordic Home & Living Co.",
        contactPerson: "Freya Lindqvist",
        email: "wholesale@nordichome.io",
        phone: "+1 (212) 555-0148",
        leadTimeDays: 7,
        status: "active",
        createdAt: daysAgo(100),
      },
      {
        code: "SUP-003",
        name: "UrbanThread Apparel Group",
        contactPerson: "Carlos Mendez",
        email: "supply@urbanthread.com",
        phone: "+1 (310) 555-0183",
        leadTimeDays: 5,
        status: "active",
        createdAt: daysAgo(85),
      },
      {
        code: "SUP-004",
        name: "FreshPeak FMCG Distributors",
        contactPerson: "Hannah Okafor",
        email: "dispatch@freshpeakfmcg.com",
        phone: "+1 (312) 555-0167",
        leadTimeDays: 2,
        status: "active",
        createdAt: daysAgo(70),
      },
      {
        code: "SUP-005",
        name: "Botanica Care Labs",
        contactPerson: "Chloe Dubois",
        email: "b2b@botanicacare.com",
        phone: "+1 (617) 555-0134",
        leadTimeDays: 6,
        status: "active",
        createdAt: daysAgo(55),
      },
    ])
    .returning();

  const [supElec, supHome, supApparel, supFmcg, supCare] = insertedSuppliers;

  // 4. Seed Retail Products (14 realistic retail SKUs across 5 categories)
  const insertedProducts = await db
    .insert(schema.products)
    .values([
      {
        sku: "ELC-1001",
        barcode: "8901234001001",
        name: "Wireless Noise-Canceling Headphones Pro",
        category: "Electronics",
        unit: "pcs",
        costPrice: 84.0,
        retailPrice: 179.99,
        reorderPoint: 80,
        supplierId: supElec.id,
        aisleLocation: "A-01",
        createdAt: daysAgo(90),
        updatedAt: now,
      },
      {
        sku: "ELC-1002",
        barcode: "8901234001002",
        name: "65W GaN Fast USB-C Wall Charger",
        category: "Electronics",
        unit: "pcs",
        costPrice: 14.5,
        retailPrice: 39.99,
        reorderPoint: 150,
        supplierId: supElec.id,
        aisleLocation: "A-04",
        createdAt: daysAgo(88),
        updatedAt: now,
      },
      {
        sku: "ELC-1003",
        barcode: "8901234001003",
        name: "4K Smart Streaming Stick HDR",
        category: "Electronics",
        unit: "pcs",
        costPrice: 22.0,
        retailPrice: 49.99,
        reorderPoint: 100,
        supplierId: supElec.id,
        aisleLocation: "A-06",
        createdAt: daysAgo(75),
        updatedAt: now,
      },
      {
        sku: "APP-2001",
        barcode: "8901234002001",
        name: "Heavyweight Organic Cotton Hoodie (Slate)",
        category: "Apparel",
        unit: "pcs",
        costPrice: 18.0,
        retailPrice: 58.0,
        reorderPoint: 120,
        supplierId: supApparel.id,
        aisleLocation: "B-02",
        createdAt: daysAgo(80),
        updatedAt: now,
      },
      {
        sku: "APP-2002",
        barcode: "8901234002002",
        name: "All-Weather Running Sneakers V3",
        category: "Apparel",
        unit: "pair",
        costPrice: 36.0,
        retailPrice: 110.0,
        reorderPoint: 90,
        supplierId: supApparel.id,
        aisleLocation: "B-08",
        createdAt: daysAgo(70),
        updatedAt: now,
      },
      {
        sku: "APP-2003",
        barcode: "8901234002003",
        name: "Performance Merino Crew Socks (3-Pack)",
        category: "Apparel",
        unit: "pack",
        costPrice: 6.5,
        retailPrice: 22.0,
        reorderPoint: 200,
        supplierId: supApparel.id,
        aisleLocation: "B-11",
        createdAt: daysAgo(65),
        updatedAt: now,
      },
      {
        sku: "HOM-3001",
        barcode: "8901234003001",
        name: "Insulated Stainless Tumbler 32oz",
        category: "Home & Living",
        unit: "pcs",
        costPrice: 9.2,
        retailPrice: 32.0,
        reorderPoint: 180,
        supplierId: supHome.id,
        aisleLocation: "C-03",
        createdAt: daysAgo(82),
        updatedAt: now,
      },
      {
        sku: "HOM-3002",
        barcode: "8901234003002",
        name: "Minimalist Ceramic Pour-Over Coffee Set",
        category: "Home & Living",
        unit: "box",
        costPrice: 19.5,
        retailPrice: 54.0,
        reorderPoint: 60,
        supplierId: supHome.id,
        aisleLocation: "C-07",
        createdAt: daysAgo(60),
        updatedAt: now,
      },
      {
        sku: "HOM-3003",
        barcode: "8901234003003",
        name: "HEPA Smart Air Purifier Compact",
        category: "Home & Living",
        unit: "box",
        costPrice: 52.0,
        retailPrice: 129.0,
        reorderPoint: 45,
        supplierId: supHome.id,
        aisleLocation: "C-12",
        createdAt: daysAgo(50),
        updatedAt: now,
      },
      {
        sku: "FMC-4001",
        barcode: "8901234004001",
        name: "Artisan Cold Brew Coffee (12-Can Case)",
        category: "FMCG & Beverages",
        unit: "carton",
        costPrice: 16.0,
        retailPrice: 34.99,
        reorderPoint: 250,
        supplierId: supFmcg.id,
        aisleLocation: "D-01",
        createdAt: daysAgo(45),
        updatedAt: now,
      },
      {
        sku: "FMC-4002",
        barcode: "8901234004002",
        name: "Organic Oat Barista Blend (6x1L Case)",
        category: "FMCG & Beverages",
        unit: "carton",
        costPrice: 11.4,
        retailPrice: 24.5,
        reorderPoint: 300,
        supplierId: supFmcg.id,
        aisleLocation: "D-04",
        createdAt: daysAgo(40),
        updatedAt: now,
      },
      {
        sku: "FMC-4003",
        barcode: "8901234004003",
        name: "Sparkling Botanical Water Variety Pack",
        category: "FMCG & Beverages",
        unit: "carton",
        costPrice: 8.8,
        retailPrice: 19.99,
        reorderPoint: 220,
        supplierId: supFmcg.id,
        aisleLocation: "D-09",
        createdAt: daysAgo(35),
        updatedAt: now,
      },
      {
        sku: "PCR-5001",
        barcode: "8901234005001",
        name: "Hydrating Ceramide Facial Cleanser 250ml",
        category: "Personal Care",
        unit: "pcs",
        costPrice: 5.4,
        retailPrice: 18.5,
        reorderPoint: 160,
        supplierId: supCare.id,
        aisleLocation: "E-02",
        createdAt: daysAgo(55),
        updatedAt: now,
      },
      {
        sku: "PCR-5002",
        barcode: "8901234005002",
        name: "Mineral Daily Sunscreen SPF 50+",
        category: "Personal Care",
        unit: "pcs",
        costPrice: 6.8,
        retailPrice: 24.0,
        reorderPoint: 140,
        supplierId: supCare.id,
        aisleLocation: "E-05",
        createdAt: daysAgo(30),
        updatedAt: now,
      },
    ])
    .returning();

  // 5. Seed Warehouse Stock Distribution (intentionally include healthy, low-stock, and out-of-stock SKUs!)
  const stockEntries: Array<{
    warehouseId: number;
    productId: number;
    quantity: number;
    rackCode: string;
    updatedAt: string;
  }> = [
    // ELC-1001: healthy (total 410)
    { warehouseId: whCentral.id, productId: insertedProducts[0].id, quantity: 240, rackCode: "A-01", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[0].id, quantity: 115, rackCode: "A-02", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[0].id, quantity: 55, rackCode: "A-01", updatedAt: now },

    // ELC-1002: LOW STOCK (total 92 < 150)
    { warehouseId: whCentral.id, productId: insertedProducts[1].id, quantity: 62, rackCode: "A-04", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[1].id, quantity: 30, rackCode: "A-05", updatedAt: now },

    // ELC-1003: healthy (total 540)
    { warehouseId: whCentral.id, productId: insertedProducts[2].id, quantity: 320, rackCode: "A-06", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[2].id, quantity: 140, rackCode: "A-06", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[2].id, quantity: 80, rackCode: "A-03", updatedAt: now },

    // APP-2001: healthy (total 760)
    { warehouseId: whCentral.id, productId: insertedProducts[3].id, quantity: 420, rackCode: "B-02", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[3].id, quantity: 210, rackCode: "B-01", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[3].id, quantity: 130, rackCode: "B-02", updatedAt: now },

    // APP-2002: LOW STOCK (total 54 < 90)
    { warehouseId: whCentral.id, productId: insertedProducts[4].id, quantity: 34, rackCode: "B-08", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[4].id, quantity: 20, rackCode: "B-07", updatedAt: now },

    // APP-2003: healthy (total 1180)
    { warehouseId: whCentral.id, productId: insertedProducts[5].id, quantity: 680, rackCode: "B-11", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[5].id, quantity: 320, rackCode: "B-10", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[5].id, quantity: 180, rackCode: "B-05", updatedAt: now },

    // HOM-3001: healthy (total 920)
    { warehouseId: whCentral.id, productId: insertedProducts[6].id, quantity: 510, rackCode: "C-03", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[6].id, quantity: 290, rackCode: "C-02", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[6].id, quantity: 120, rackCode: "C-01", updatedAt: now },

    // HOM-3002: OUT OF STOCK (total 0)
    { warehouseId: whCentral.id, productId: insertedProducts[7].id, quantity: 0, rackCode: "C-07", updatedAt: now },

    // HOM-3003: healthy (total 215)
    { warehouseId: whCentral.id, productId: insertedProducts[8].id, quantity: 140, rackCode: "C-12", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[8].id, quantity: 75, rackCode: "C-09", updatedAt: now },

    // FMC-4001: healthy (total 1640)
    { warehouseId: whCentral.id, productId: insertedProducts[9].id, quantity: 840, rackCode: "D-01", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[9].id, quantity: 420, rackCode: "D-01", updatedAt: now },
    { warehouseId: whSouth.id, productId: insertedProducts[9].id, quantity: 380, rackCode: "F-02", updatedAt: now },

    // FMC-4002: healthy (total 1890)
    { warehouseId: whCentral.id, productId: insertedProducts[10].id, quantity: 910, rackCode: "D-04", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[10].id, quantity: 520, rackCode: "D-03", updatedAt: now },
    { warehouseId: whSouth.id, productId: insertedProducts[10].id, quantity: 460, rackCode: "F-04", updatedAt: now },

    // FMC-4003: LOW STOCK (total 145 < 220)
    { warehouseId: whCentral.id, productId: insertedProducts[11].id, quantity: 95, rackCode: "D-09", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[11].id, quantity: 50, rackCode: "D-02", updatedAt: now },

    // PCR-5001: healthy (total 690)
    { warehouseId: whCentral.id, productId: insertedProducts[12].id, quantity: 390, rackCode: "E-02", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[12].id, quantity: 190, rackCode: "E-01", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[12].id, quantity: 110, rackCode: "E-01", updatedAt: now },

    // PCR-5002: LOW STOCK (total 68 < 140)
    { warehouseId: whCentral.id, productId: insertedProducts[13].id, quantity: 48, rackCode: "E-05", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[13].id, quantity: 20, rackCode: "E-04", updatedAt: now },
  ];

  await db.insert(schema.warehouseStock).values(stockEntries);

  // 6. Seed Realistic 10-day Stock Movement Ledger
  await db.insert(schema.stockMovements).values([
    {
      referenceNo: "IN-2026-0901",
      type: "inbound",
      productId: insertedProducts[0].id,
      fromWarehouseId: null,
      toWarehouseId: whCentral.id,
      quantity: 180,
      unitCost: 84.0,
      notes: "Quarterly restock from Apex Consumer Electronics",
      performedBy: "Alex Morgan",
      createdAt: daysAgo(9),
    },
    {
      referenceNo: "OUT-2026-1410",
      type: "outbound",
      productId: insertedProducts[9].id,
      fromWarehouseId: whCentral.id,
      toWarehouseId: null,
      quantity: 220,
      unitCost: 16.0,
      notes: "Store replenishment batch — Metro Flagship Stores",
      performedBy: "Jordan Lee",
      createdAt: daysAgo(8),
    },
    {
      referenceNo: "TRF-2026-0302",
      type: "transfer",
      productId: insertedProducts[3].id,
      fromWarehouseId: whCentral.id,
      toWarehouseId: whEast.id,
      quantity: 150,
      unitCost: 18.0,
      notes: "Seasonal apparel rebalance to East Fulfillment DC",
      performedBy: "Alex Morgan",
      createdAt: daysAgo(7),
    },
    {
      referenceNo: "IN-2026-0914",
      type: "inbound",
      productId: insertedProducts[10].id,
      fromWarehouseId: null,
      toWarehouseId: whCentral.id,
      quantity: 480,
      unitCost: 11.4,
      notes: "FreshPeak weekly milk carton delivery",
      performedBy: "Jordan Lee",
      createdAt: daysAgo(6),
    },
    {
      referenceNo: "OUT-2026-1445",
      type: "outbound",
      productId: insertedProducts[1].id,
      fromWarehouseId: whEast.id,
      toWarehouseId: null,
      quantity: 140,
      unitCost: 14.5,
      notes: "Weekend flash promo fulfillment",
      performedBy: "Jordan Lee",
      createdAt: daysAgo(5),
    },
    {
      referenceNo: "IN-2026-0928",
      type: "inbound",
      productId: insertedProducts[6].id,
      fromWarehouseId: null,
      toWarehouseId: whEast.id,
      quantity: 260,
      unitCost: 9.2,
      notes: "Nordic Home bulk container arrival",
      performedBy: "Priya Patel",
      createdAt: daysAgo(4),
    },
    {
      referenceNo: "OUT-2026-1488",
      type: "outbound",
      productId: insertedProducts[7].id,
      fromWarehouseId: whCentral.id,
      toWarehouseId: null,
      quantity: 65,
      unitCost: 19.5,
      notes: "Final stock dispatched to Downtown Retail Store #14",
      performedBy: "Jordan Lee",
      createdAt: daysAgo(3),
    },
    {
      referenceNo: "ADJ-2026-0041",
      type: "adjustment",
      productId: insertedProducts[12].id,
      fromWarehouseId: null,
      toWarehouseId: whCentral.id,
      quantity: -8,
      unitCost: 5.4,
      notes: "Cycle count variance — damaged outer packaging write-off",
      performedBy: "Alex Morgan",
      createdAt: daysAgo(2),
    },
    {
      referenceNo: "IN-2026-0952",
      type: "inbound",
      productId: insertedProducts[5].id,
      fromWarehouseId: null,
      toWarehouseId: whCentral.id,
      quantity: 350,
      unitCost: 6.5,
      notes: "UrbanThread autumn replenishment",
      performedBy: "Priya Patel",
      createdAt: daysAgo(2),
    },
    {
      referenceNo: "TRF-2026-0319",
      type: "transfer",
      productId: insertedProducts[2].id,
      fromWarehouseId: whCentral.id,
      toWarehouseId: whNorth.id,
      quantity: 80,
      unitCost: 22.0,
      notes: "North Express regional buffer allocation",
      performedBy: "Jordan Lee",
      createdAt: daysAgo(1),
    },
    {
      referenceNo: "OUT-2026-1512",
      type: "outbound",
      productId: insertedProducts[4].id,
      fromWarehouseId: whCentral.id,
      toWarehouseId: null,
      quantity: 75,
      unitCost: 36.0,
      notes: "Retail Chain Omni-channel Order #8832",
      performedBy: "Jordan Lee",
      createdAt: daysAgo(1),
    },
    {
      referenceNo: "IN-2026-0968",
      type: "inbound",
      productId: insertedProducts[8].id,
      fromWarehouseId: null,
      toWarehouseId: whCentral.id,
      quantity: 120,
      unitCost: 52.0,
      notes: "HEPA Air Purifier restock pallet #04",
      performedBy: "Alex Morgan",
      createdAt: now,
    },
  ]);

  // 7. Seed Purchase Orders
  await db.insert(schema.purchaseOrders).values([
    {
      poNumber: "PO-2026-0401",
      supplierId: supHome.id,
      warehouseId: whCentral.id,
      productId: insertedProducts[7].id,
      quantity: 150,
      totalCost: 150 * 19.5,
      status: "in_transit",
      expectedDate: daysFromNow(2),
      createdBy: "Alex Morgan",
      createdAt: daysAgo(3),
    },
    {
      poNumber: "PO-2026-0402",
      supplierId: supElec.id,
      warehouseId: whCentral.id,
      productId: insertedProducts[1].id,
      quantity: 300,
      totalCost: 300 * 14.5,
      status: "pending",
      expectedDate: daysFromNow(4),
      createdBy: "Alex Morgan",
      createdAt: daysAgo(1),
    },
    {
      poNumber: "PO-2026-0403",
      supplierId: supApparel.id,
      warehouseId: whEast.id,
      productId: insertedProducts[4].id,
      quantity: 120,
      totalCost: 120 * 36.0,
      status: "pending",
      expectedDate: daysFromNow(5),
      createdBy: "Alex Morgan",
      createdAt: now,
    },
    {
      poNumber: "PO-2026-0398",
      supplierId: supFmcg.id,
      warehouseId: whCentral.id,
      productId: insertedProducts[10].id,
      quantity: 480,
      totalCost: 480 * 11.4,
      status: "received",
      expectedDate: daysAgo(6).slice(0, 10),
      createdBy: "Alex Morgan",
      createdAt: daysAgo(9),
    },
  ]);
}
