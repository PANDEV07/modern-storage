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

  // 1. Seed Gudang
  const insertedWarehouses = await db
    .insert(schema.warehouses)
    .values([
      {
        code: "GDG-CKR-01",
        name: "Gudang Pusat Distribusi Cikarang",
        location: "Kawasan Industri Jababeka II, Blok B4, Bekasi",
        manager: "Siti Rahmawati",
        capacity: 15000,
        zones: 12,
        status: "active",
        createdAt: daysAgo(120),
      },
      {
        code: "GDG-SBY-02",
        name: "DC Retail Jawa Timur Surabaya",
        location: "Kawasan Pergudangan Margomulyo, Unit 18, Surabaya",
        manager: "Budi Santoso",
        capacity: 10000,
        zones: 8,
        status: "active",
        createdAt: daysAgo(95),
      },
      {
        code: "GDG-BDG-03",
        name: "Depot Ekspres Bandung Raya",
        location: "Jl. Soekarno-Hatta No. 412, Gedebage, Bandung",
        manager: "Nadia Putri",
        capacity: 6500,
        zones: 6,
        status: "active",
        createdAt: daysAgo(60),
      },
      {
        code: "GDG-MKS-04",
        name: "Gudang Cadangan & Cold-Chain Makassar",
        location: "Kawasan Industri Makassar (KIMA), Dock 9",
        manager: "Hendra Wijaya",
        capacity: 4500,
        zones: 4,
        status: "maintenance",
        createdAt: daysAgo(45),
      },
    ])
    .returning();

  const [whCentral, whEast, whNorth, whSouth] = insertedWarehouses;

  // 2. Seed Pengguna (Admin & Staff Gudang)
  await db.insert(schema.users).values([
    {
      name: "Rangga Pratama",
      email: "admin@modernstorage.io",
      passwordHash: hashPassword("admin123"),
      role: "admin",
      warehouseId: whCentral.id,
      isActive: 1,
      createdAt: daysAgo(120),
    },
    {
      name: "Dimas Saputra",
      email: "staff@modernstorage.io",
      passwordHash: hashPassword("staff123"),
      role: "staff",
      warehouseId: whEast.id,
      isActive: 1,
      createdAt: daysAgo(90),
    },
    {
      name: "Ayu Lestari",
      email: "ayu.lestari@modernstorage.io",
      passwordHash: hashPassword("staff123"),
      role: "staff",
      warehouseId: whNorth.id,
      isActive: 1,
      createdAt: daysAgo(50),
    },
  ]);

  // 3. Seed Supplier
  const insertedSuppliers = await db
    .insert(schema.suppliers)
    .values([
      {
        code: "SUP-001",
        name: "PT Nusantara Elektronika Mandiri",
        contactPerson: "Daniel Gunawan",
        email: "order@nusantaraelektronika.co.id",
        phone: "+62 21 5550 1920",
        leadTimeDays: 4,
        status: "active",
        createdAt: daysAgo(110),
      },
      {
        code: "SUP-002",
        name: "CV Griya Modern Living",
        contactPerson: "Kartika Sari",
        email: "grosir@griyamodern.id",
        phone: "+62 21 5550 1488",
        leadTimeDays: 7,
        status: "active",
        createdAt: daysAgo(100),
      },
      {
        code: "SUP-003",
        name: "PT Sandang Urban Indonesia",
        contactPerson: "Reza Mahendra",
        email: "supply@sandangurban.co.id",
        phone: "+62 22 5550 1830",
        leadTimeDays: 5,
        status: "active",
        createdAt: daysAgo(85),
      },
      {
        code: "SUP-004",
        name: "PT Segar Prima FMCG Distribusi",
        contactPerson: "Rina Kusuma",
        email: "dispatch@segarprima.co.id",
        phone: "+62 31 5550 1672",
        leadTimeDays: 2,
        status: "active",
        createdAt: daysAgo(70),
      },
      {
        code: "SUP-005",
        name: "PT Botanika Care Nusantara",
        contactPerson: "Clara Wijaya",
        email: "b2b@botanikacare.id",
        phone: "+62 21 5550 1345",
        leadTimeDays: 6,
        status: "active",
        createdAt: daysAgo(55),
      },
    ])
    .returning();

  const [supElec, supHome, supApparel, supFmcg, supCare] = insertedSuppliers;

  // 4. Seed Produk Retail (14 SKU realistis dalam Rupiah)
  const insertedProducts = await db
    .insert(schema.products)
    .values([
      {
        sku: "ELC-1001",
        barcode: "8991234001001",
        name: "Headphone Wireless ANC Pro",
        category: "Elektronik",
        unit: "pcs",
        costPrice: 850000,
        retailPrice: 1499000,
        reorderPoint: 80,
        supplierId: supElec.id,
        aisleLocation: "A-01",
        createdAt: daysAgo(90),
        updatedAt: now,
      },
      {
        sku: "ELC-1002",
        barcode: "8991234001002",
        name: "Charger GaN Fast USB-C 65W",
        category: "Elektronik",
        unit: "pcs",
        costPrice: 165000,
        retailPrice: 349000,
        reorderPoint: 150,
        supplierId: supElec.id,
        aisleLocation: "A-04",
        createdAt: daysAgo(88),
        updatedAt: now,
      },
      {
        sku: "ELC-1003",
        barcode: "8991234001003",
        name: "Smart TV Stick 4K HDR",
        category: "Elektronik",
        unit: "pcs",
        costPrice: 280000,
        retailPrice: 549000,
        reorderPoint: 100,
        supplierId: supElec.id,
        aisleLocation: "A-06",
        createdAt: daysAgo(75),
        updatedAt: now,
      },
      {
        sku: "APP-2001",
        barcode: "8991234002001",
        name: "Hoodie Katun Organik Heavyweight",
        category: "Pakaian & Fashion",
        unit: "pcs",
        costPrice: 185000,
        retailPrice: 429000,
        reorderPoint: 120,
        supplierId: supApparel.id,
        aisleLocation: "B-02",
        createdAt: daysAgo(80),
        updatedAt: now,
      },
      {
        sku: "APP-2002",
        barcode: "8991234002002",
        name: "Sepatu Lari All-Weather V3",
        category: "Pakaian & Fashion",
        unit: "pasang",
        costPrice: 390000,
        retailPrice: 899000,
        reorderPoint: 90,
        supplierId: supApparel.id,
        aisleLocation: "B-08",
        createdAt: daysAgo(70),
        updatedAt: now,
      },
      {
        sku: "APP-2003",
        barcode: "8991234002003",
        name: "Kaus Kaki Olahraga Merino (Isi 3)",
        category: "Pakaian & Fashion",
        unit: "pack",
        costPrice: 55000,
        retailPrice: 149000,
        reorderPoint: 200,
        supplierId: supApparel.id,
        aisleLocation: "B-11",
        createdAt: daysAgo(65),
        updatedAt: now,
      },
      {
        sku: "HOM-3001",
        barcode: "8991234003001",
        name: "Tumbler Stainless Vakum 950ml",
        category: "Rumah Tangga",
        unit: "pcs",
        costPrice: 95000,
        retailPrice: 249000,
        reorderPoint: 180,
        supplierId: supHome.id,
        aisleLocation: "C-03",
        createdAt: daysAgo(82),
        updatedAt: now,
      },
      {
        sku: "HOM-3002",
        barcode: "8991234003002",
        name: "Set Seduh Kopi Keramik Minimalis",
        category: "Rumah Tangga",
        unit: "box",
        costPrice: 210000,
        retailPrice: 489000,
        reorderPoint: 60,
        supplierId: supHome.id,
        aisleLocation: "C-07",
        createdAt: daysAgo(60),
        updatedAt: now,
      },
      {
        sku: "HOM-3003",
        barcode: "8991234003003",
        name: "Air Purifier HEPA Smart Compact",
        category: "Rumah Tangga",
        unit: "box",
        costPrice: 640000,
        retailPrice: 1299000,
        reorderPoint: 45,
        supplierId: supHome.id,
        aisleLocation: "C-12",
        createdAt: daysAgo(50),
        updatedAt: now,
      },
      {
        sku: "FMC-4001",
        barcode: "8991234004001",
        name: "Kopi Cold Brew Artisan (Karton 12 Kaleng)",
        category: "Makanan & Minuman",
        unit: "karton",
        costPrice: 165000,
        retailPrice: 299000,
        reorderPoint: 250,
        supplierId: supFmcg.id,
        aisleLocation: "D-01",
        createdAt: daysAgo(45),
        updatedAt: now,
      },
      {
        sku: "FMC-4002",
        barcode: "8991234004002",
        name: "Susu Oat Barista Organik (Karton 6x1L)",
        category: "Makanan & Minuman",
        unit: "karton",
        costPrice: 145000,
        retailPrice: 255000,
        reorderPoint: 300,
        supplierId: supFmcg.id,
        aisleLocation: "D-04",
        createdAt: daysAgo(40),
        updatedAt: now,
      },
      {
        sku: "FMC-4003",
        barcode: "8991234004003",
        name: "Air Mineral Sparkling Botanikal (Karton)",
        category: "Makanan & Minuman",
        unit: "karton",
        costPrice: 92000,
        retailPrice: 179000,
        reorderPoint: 220,
        supplierId: supFmcg.id,
        aisleLocation: "D-09",
        createdAt: daysAgo(35),
        updatedAt: now,
      },
      {
        sku: "PCR-5001",
        barcode: "8991234005001",
        name: "Sabun Wajah Ceramide Hydrating 250ml",
        category: "Perawatan Diri",
        unit: "pcs",
        costPrice: 58000,
        retailPrice: 139000,
        reorderPoint: 160,
        supplierId: supCare.id,
        aisleLocation: "E-02",
        createdAt: daysAgo(55),
        updatedAt: now,
      },
      {
        sku: "PCR-5002",
        barcode: "8991234005002",
        name: "Sunscreen Mineral Harian SPF 50+",
        category: "Perawatan Diri",
        unit: "pcs",
        costPrice: 72000,
        retailPrice: 169000,
        reorderPoint: 140,
        supplierId: supCare.id,
        aisleLocation: "E-05",
        createdAt: daysAgo(30),
        updatedAt: now,
      },
    ])
    .returning();

  // 5. Seed Distribusi Stok per Gudang
  const stockEntries: Array<{
    warehouseId: number;
    productId: number;
    quantity: number;
    rackCode: string;
    updatedAt: string;
  }> = [
    { warehouseId: whCentral.id, productId: insertedProducts[0].id, quantity: 240, rackCode: "A-01", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[0].id, quantity: 115, rackCode: "A-02", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[0].id, quantity: 55, rackCode: "A-01", updatedAt: now },

    { warehouseId: whCentral.id, productId: insertedProducts[1].id, quantity: 62, rackCode: "A-04", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[1].id, quantity: 30, rackCode: "A-05", updatedAt: now },

    { warehouseId: whCentral.id, productId: insertedProducts[2].id, quantity: 320, rackCode: "A-06", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[2].id, quantity: 140, rackCode: "A-06", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[2].id, quantity: 80, rackCode: "A-03", updatedAt: now },

    { warehouseId: whCentral.id, productId: insertedProducts[3].id, quantity: 420, rackCode: "B-02", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[3].id, quantity: 210, rackCode: "B-01", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[3].id, quantity: 130, rackCode: "B-02", updatedAt: now },

    { warehouseId: whCentral.id, productId: insertedProducts[4].id, quantity: 34, rackCode: "B-08", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[4].id, quantity: 20, rackCode: "B-07", updatedAt: now },

    { warehouseId: whCentral.id, productId: insertedProducts[5].id, quantity: 680, rackCode: "B-11", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[5].id, quantity: 320, rackCode: "B-10", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[5].id, quantity: 180, rackCode: "B-05", updatedAt: now },

    { warehouseId: whCentral.id, productId: insertedProducts[6].id, quantity: 510, rackCode: "C-03", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[6].id, quantity: 290, rackCode: "C-02", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[6].id, quantity: 120, rackCode: "C-01", updatedAt: now },

    { warehouseId: whCentral.id, productId: insertedProducts[7].id, quantity: 0, rackCode: "C-07", updatedAt: now },

    { warehouseId: whCentral.id, productId: insertedProducts[8].id, quantity: 140, rackCode: "C-12", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[8].id, quantity: 75, rackCode: "C-09", updatedAt: now },

    { warehouseId: whCentral.id, productId: insertedProducts[9].id, quantity: 840, rackCode: "D-01", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[9].id, quantity: 420, rackCode: "D-01", updatedAt: now },
    { warehouseId: whSouth.id, productId: insertedProducts[9].id, quantity: 380, rackCode: "F-02", updatedAt: now },

    { warehouseId: whCentral.id, productId: insertedProducts[10].id, quantity: 910, rackCode: "D-04", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[10].id, quantity: 520, rackCode: "D-03", updatedAt: now },
    { warehouseId: whSouth.id, productId: insertedProducts[10].id, quantity: 460, rackCode: "F-04", updatedAt: now },

    { warehouseId: whCentral.id, productId: insertedProducts[11].id, quantity: 95, rackCode: "D-09", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[11].id, quantity: 50, rackCode: "D-02", updatedAt: now },

    { warehouseId: whCentral.id, productId: insertedProducts[12].id, quantity: 390, rackCode: "E-02", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[12].id, quantity: 190, rackCode: "E-01", updatedAt: now },
    { warehouseId: whNorth.id, productId: insertedProducts[12].id, quantity: 110, rackCode: "E-01", updatedAt: now },

    { warehouseId: whCentral.id, productId: insertedProducts[13].id, quantity: 48, rackCode: "E-05", updatedAt: now },
    { warehouseId: whEast.id, productId: insertedProducts[13].id, quantity: 20, rackCode: "E-04", updatedAt: now },
  ];

  await db.insert(schema.warehouseStock).values(stockEntries);

  // 6. Seed Riwayat Pergerakan Stok 10 Hari Terakhir
  await db.insert(schema.stockMovements).values([
    {
      referenceNo: "IN-2026-0901",
      type: "inbound",
      productId: insertedProducts[0].id,
      fromWarehouseId: null,
      toWarehouseId: whCentral.id,
      quantity: 180,
      unitCost: 850000,
      notes: "Restok kuartalan dari PT Nusantara Elektronika Mandiri",
      performedBy: "Rangga Pratama",
      createdAt: daysAgo(9),
    },
    {
      referenceNo: "OUT-2026-1410",
      type: "outbound",
      productId: insertedProducts[9].id,
      fromWarehouseId: whCentral.id,
      toWarehouseId: null,
      quantity: 220,
      unitCost: 165000,
      notes: "Pengiriman rutin ke gerai retail Jabodetabek",
      performedBy: "Dimas Saputra",
      createdAt: daysAgo(8),
    },
    {
      referenceNo: "TRF-2026-0302",
      type: "transfer",
      productId: insertedProducts[3].id,
      fromWarehouseId: whCentral.id,
      toWarehouseId: whEast.id,
      quantity: 150,
      unitCost: 185000,
      notes: "Penyeimbangan stok fashion ke DC Surabaya",
      performedBy: "Rangga Pratama",
      createdAt: daysAgo(7),
    },
    {
      referenceNo: "IN-2026-0914",
      type: "inbound",
      productId: insertedProducts[10].id,
      fromWarehouseId: null,
      toWarehouseId: whCentral.id,
      quantity: 480,
      unitCost: 145000,
      notes: "Penerimaan mingguan susu oat dari PT Segar Prima",
      performedBy: "Dimas Saputra",
      createdAt: daysAgo(6),
    },
    {
      referenceNo: "OUT-2026-1445",
      type: "outbound",
      productId: insertedProducts[1].id,
      fromWarehouseId: whEast.id,
      toWarehouseId: null,
      quantity: 140,
      unitCost: 165000,
      notes: "Pemenuhan promo akhir pekan gerai Surabaya",
      performedBy: "Dimas Saputra",
      createdAt: daysAgo(5),
    },
    {
      referenceNo: "IN-2026-0928",
      type: "inbound",
      productId: insertedProducts[6].id,
      fromWarehouseId: null,
      toWarehouseId: whEast.id,
      quantity: 260,
      unitCost: 95000,
      notes: "Kedatangan kontainer CV Griya Modern Living",
      performedBy: "Ayu Lestari",
      createdAt: daysAgo(4),
    },
    {
      referenceNo: "OUT-2026-1488",
      type: "outbound",
      productId: insertedProducts[7].id,
      fromWarehouseId: whCentral.id,
      toWarehouseId: null,
      quantity: 65,
      unitCost: 210000,
      notes: "Pengiriman stok terakhir ke Toko Cabang #14 Senayan",
      performedBy: "Dimas Saputra",
      createdAt: daysAgo(3),
    },
    {
      referenceNo: "ADJ-2026-0041",
      type: "adjustment",
      productId: insertedProducts[12].id,
      fromWarehouseId: null,
      toWarehouseId: whCentral.id,
      quantity: -8,
      unitCost: 58000,
      notes: "Selisih stock opname — kemasan luar rusak",
      performedBy: "Rangga Pratama",
      createdAt: daysAgo(2),
    },
    {
      referenceNo: "IN-2026-0952",
      type: "inbound",
      productId: insertedProducts[5].id,
      fromWarehouseId: null,
      toWarehouseId: whCentral.id,
      quantity: 350,
      unitCost: 55000,
      notes: "Restok bulanan PT Sandang Urban Indonesia",
      performedBy: "Ayu Lestari",
      createdAt: daysAgo(2),
    },
    {
      referenceNo: "TRF-2026-0319",
      type: "transfer",
      productId: insertedProducts[2].id,
      fromWarehouseId: whCentral.id,
      toWarehouseId: whNorth.id,
      quantity: 80,
      unitCost: 280000,
      notes: "Alokasi buffer regional Depot Bandung",
      performedBy: "Dimas Saputra",
      createdAt: daysAgo(1),
    },
    {
      referenceNo: "OUT-2026-1512",
      type: "outbound",
      productId: insertedProducts[4].id,
      fromWarehouseId: whCentral.id,
      toWarehouseId: null,
      quantity: 75,
      unitCost: 390000,
      notes: "Pesanan omni-channel cabang retail #8832",
      performedBy: "Dimas Saputra",
      createdAt: daysAgo(1),
    },
    {
      referenceNo: "IN-2026-0968",
      type: "inbound",
      productId: insertedProducts[8].id,
      fromWarehouseId: null,
      toWarehouseId: whCentral.id,
      quantity: 120,
      unitCost: 640000,
      notes: "Penerimaan palet #04 Air Purifier HEPA",
      performedBy: "Rangga Pratama",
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
      totalCost: 150 * 210000,
      status: "in_transit",
      expectedDate: daysFromNow(2),
      createdBy: "Rangga Pratama",
      createdAt: daysAgo(3),
    },
    {
      poNumber: "PO-2026-0402",
      supplierId: supElec.id,
      warehouseId: whCentral.id,
      productId: insertedProducts[1].id,
      quantity: 300,
      totalCost: 300 * 165000,
      status: "pending",
      expectedDate: daysFromNow(4),
      createdBy: "Rangga Pratama",
      createdAt: daysAgo(1),
    },
    {
      poNumber: "PO-2026-0403",
      supplierId: supApparel.id,
      warehouseId: whEast.id,
      productId: insertedProducts[4].id,
      quantity: 120,
      totalCost: 120 * 390000,
      status: "pending",
      expectedDate: daysFromNow(5),
      createdBy: "Rangga Pratama",
      createdAt: now,
    },
    {
      poNumber: "PO-2026-0398",
      supplierId: supFmcg.id,
      warehouseId: whCentral.id,
      productId: insertedProducts[10].id,
      quantity: 480,
      totalCost: 480 * 145000,
      status: "received",
      expectedDate: daysAgo(6).slice(0, 10),
      createdBy: "Rangga Pratama",
      createdAt: daysAgo(9),
    },
  ]);
}
