import bcrypt from "bcryptjs";
import { count } from "drizzle-orm";
import type { AppDatabase } from "./index";
import * as schema from "./schema";

function daysAgoIso(days: number, hourOffset = 9): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hourOffset, (days * 13) % 60, 0, 0);
  return d.toISOString();
}

export async function seedDatabaseIfEmpty(db: AppDatabase): Promise<void> {
  const [{ value: existingUsers }] = await db
    .select({ value: count() })
    .from(schema.users);

  if (existingUsers > 0) return;

  const now = new Date().toISOString();

  // 1. Seed 3 Akun Pengguna (ADMIN, STAFF_GUDANG, VIEWER)
  const insertedUsers = await db
    .insert(schema.users)
    .values([
      {
        name: "Rangga Pratama",
        email: "admin@gudang.id",
        passwordHash: bcrypt.hashSync("admin123", 10),
        role: "ADMIN",
        isActive: 1,
        createdAt: daysAgoIso(90),
      },
      {
        name: "Dimas Saputra",
        email: "staf@gudang.id",
        passwordHash: bcrypt.hashSync("staf123", 10),
        role: "STAFF_GUDANG",
        isActive: 1,
        createdAt: daysAgoIso(85),
      },
      {
        name: "Nadia Kusuma",
        email: "viewer@gudang.id",
        passwordHash: bcrypt.hashSync("viewer123", 10),
        role: "VIEWER",
        isActive: 1,
        createdAt: daysAgoIso(80),
      },
    ])
    .returning();

  const [adminUser, staffUser] = insertedUsers;

  // 2. Seed 2 Gudang
  const insertedWarehouses = await db
    .insert(schema.warehouses)
    .values([
      {
        code: "GDG-CKR",
        name: "Gudang Pusat Cikarang",
        address: "Kawasan Industri Jababeka II, Blok B4, Kab. Bekasi",
        isActive: 1,
        createdAt: daysAgoIso(90),
      },
      {
        code: "GDG-SBY",
        name: "Gudang Cabang Surabaya",
        address: "Kawasan Pergudangan Margomulyo, Unit 18, Surabaya",
        isActive: 1,
        createdAt: daysAgoIso(85),
      },
    ])
    .returning();

  const [whCikarang, whSurabaya] = insertedWarehouses;

  // 3. Seed 5 Kategori
  const insertedCategories = await db
    .insert(schema.categories)
    .values([
      { name: "Elektronik", createdAt: daysAgoIso(90) },
      { name: "Perlengkapan Kantor", createdAt: daysAgoIso(90) },
      { name: "Peralatan Rumah Tangga", createdAt: daysAgoIso(90) },
      { name: "Makanan & Minuman", createdAt: daysAgoIso(90) },
      { name: "Kebersihan & Perawatan", createdAt: daysAgoIso(90) },
    ])
    .returning();

  const [catElec, catOffice, catHome, catFnb, catClean] = insertedCategories;

  // 4. Seed 6 Satuan
  const insertedUnits = await db
    .insert(schema.units)
    .values([
      { name: "Buah", symbol: "pcs", createdAt: daysAgoIso(90) },
      { name: "Kotak", symbol: "box", createdAt: daysAgoIso(90) },
      { name: "Kemasan", symbol: "pack", createdAt: daysAgoIso(90) },
      { name: "Karton", symbol: "karton", createdAt: daysAgoIso(90) },
      { name: "Unit", symbol: "unit", createdAt: daysAgoIso(90) },
      { name: "Rim", symbol: "rim", createdAt: daysAgoIso(90) },
    ])
    .returning();

  const [uPcs, uBox, uPack, uKarton, uUnit, uRim] = insertedUnits;

  // 5. Seed 5 Pemasok
  const insertedSuppliers = await db
    .insert(schema.suppliers)
    .values([
      {
        name: "PT Nusantara Elektronika Mandiri",
        contactName: "Budi Hartono",
        phone: "021-8910-4421",
        address: "Jl. Industri Selatan VII No. 12, Cikarang",
        createdAt: daysAgoIso(90),
      },
      {
        name: "CV Sinar Kertas & ATK Jaya",
        contactName: "Dewi Anggraini",
        phone: "021-6294-1180",
        address: "Jl. Mangga Dua Raya No. 88, Jakarta Pusat",
        createdAt: daysAgoIso(88),
      },
      {
        name: "PT Griya Perabot Sejahtera",
        contactName: "Hendra Wijaya",
        phone: "031-7491-3302",
        address: "Jl. Raya Rungkut Industri III No. 45, Surabaya",
        createdAt: daysAgoIso(85),
      },
      {
        name: "PT Sumber Pangan Distribusi",
        contactName: "Siti Nurhaliza",
        phone: "021-5439-7712",
        address: "Jl. Daan Mogot KM 18, Tangerang",
        createdAt: daysAgoIso(82),
      },
      {
        name: "PT Bersih Prima Nusantara",
        contactName: "Arif Budiman",
        phone: "022-7312-9045",
        address: "Jl. Soekarno-Hatta No. 520, Bandung",
        createdAt: daysAgoIso(80),
      },
    ])
    .returning();

  const [supElec, supAtk, supHome, supFnb, supClean] = insertedSuppliers;

  // 6. Seed 30 Barang Realistis Indonesia
  const productSeeds: Array<{
    sku: string;
    name: string;
    categoryId: number;
    unitId: number;
    rackLocation: string;
    minStock: number;
    buyPrice: number;
    sellPrice: number;
    supplierId: number;
    initCkr: number;
    initSby: number;
  }> = [
    // Elektronik (6)
    { sku: "ELK-001", name: "Headphone Wireless Bluetooth ANC", categoryId: catElec.id, unitId: uUnit.id, rackLocation: "A-01", minStock: 15, buyPrice: 520000, sellPrice: 899000, supplierId: supElec.id, initCkr: 45, initSby: 22 },
    { sku: "ELK-002", name: "Adaptor Charger GaN USB-C 65W", categoryId: catElec.id, unitId: uPcs.id, rackLocation: "A-02", minStock: 30, buyPrice: 145000, sellPrice: 279000, supplierId: supElec.id, initCkr: 18, initSby: 8 },
    { sku: "ELK-003", name: "Kabel Data USB-C Fast Charge 2m", categoryId: catElec.id, unitId: uPcs.id, rackLocation: "A-03", minStock: 50, buyPrice: 32000, sellPrice: 75000, supplierId: supElec.id, initCkr: 140, initSby: 75 },
    { sku: "ELK-004", name: "Mouse Wireless Ergonomis Silent", categoryId: catElec.id, unitId: uUnit.id, rackLocation: "A-04", minStock: 25, buyPrice: 85000, sellPrice: 169000, supplierId: supElec.id, initCkr: 60, initSby: 34 },
    { sku: "ELK-005", name: "Keyboard Mekanikal Kompak 75%", categoryId: catElec.id, unitId: uUnit.id, rackLocation: "A-05", minStock: 12, buyPrice: 310000, sellPrice: 549000, supplierId: supElec.id, initCkr: 0, initSby: 0 },
    { sku: "ELK-006", name: "Stop Kontak 4 Lubang + Surge Protector", categoryId: catElec.id, unitId: uPcs.id, rackLocation: "A-06", minStock: 20, buyPrice: 68000, sellPrice: 125000, supplierId: supElec.id, initCkr: 52, initSby: 28 },

    // Perlengkapan Kantor (6)
    { sku: "ATK-001", name: "Kertas HVS A4 80gsm (1 Rim)", categoryId: catOffice.id, unitId: uRim.id, rackLocation: "B-01", minStock: 80, buyPrice: 46000, sellPrice: 62000, supplierId: supAtk.id, initCkr: 210, initSby: 115 },
    { sku: "ATK-002", name: "Pulpen Gel Hitam 0.5mm (Isi 12)", categoryId: catOffice.id, unitId: uBox.id, rackLocation: "B-02", minStock: 40, buyPrice: 28000, sellPrice: 45000, supplierId: supAtk.id, initCkr: 95, initSby: 50 },
    { sku: "ATK-003", name: "Map Ordner Folio Lever Arch 7cm", categoryId: catOffice.id, unitId: uPcs.id, rackLocation: "B-03", minStock: 35, buyPrice: 21000, sellPrice: 36000, supplierId: supAtk.id, initCkr: 22, initSby: 10 },
    { sku: "ATK-004", name: "Tinta Printer Hitam Botol 70ml", categoryId: catOffice.id, unitId: uPcs.id, rackLocation: "B-04", minStock: 25, buyPrice: 72000, sellPrice: 105000, supplierId: supAtk.id, initCkr: 58, initSby: 24 },
    { sku: "ATK-005", name: "Lakban Bening Packing 48mm x 90m", categoryId: catOffice.id, unitId: uPack.id, rackLocation: "B-05", minStock: 60, buyPrice: 54000, sellPrice: 78000, supplierId: supAtk.id, initCkr: 130, initSby: 64 },
    { sku: "ATK-006", name: "Sticky Notes 76x76mm Warna Pastel", categoryId: catOffice.id, unitId: uPack.id, rackLocation: "B-06", minStock: 30, buyPrice: 14000, sellPrice: 25000, supplierId: supAtk.id, initCkr: 74, initSby: 40 },

    // Peralatan Rumah Tangga (6)
    { sku: "RMT-001", name: "Tumbler Stainless Vakum 900ml", categoryId: catHome.id, unitId: uPcs.id, rackLocation: "C-01", minStock: 30, buyPrice: 88000, sellPrice: 185000, supplierId: supHome.id, initCkr: 85, initSby: 42 },
    { sku: "RMT-002", name: "Teko Listrik Stainless 1.8 Liter", categoryId: catHome.id, unitId: uUnit.id, rackLocation: "C-02", minStock: 15, buyPrice: 135000, sellPrice: 249000, supplierId: supHome.id, initCkr: 11, initSby: 4 },
    { sku: "RMT-003", name: "Wadah Makan Kaca Kedap Udara (Set 3)", categoryId: catHome.id, unitId: uBox.id, rackLocation: "C-03", minStock: 20, buyPrice: 92000, sellPrice: 165000, supplierId: supHome.id, initCkr: 48, initSby: 25 },
    { sku: "RMT-004", name: "Lampu LED Bohlam 12W Putih Hangat", categoryId: catHome.id, unitId: uBox.id, rackLocation: "C-04", minStock: 50, buyPrice: 24000, sellPrice: 42000, supplierId: supHome.id, initCkr: 165, initSby: 82 },
    { sku: "RMT-005", name: "Rak Penyimpanan Lipat 4 Susun", categoryId: catHome.id, unitId: uUnit.id, rackLocation: "C-05", minStock: 10, buyPrice: 175000, sellPrice: 315000, supplierId: supHome.id, initCkr: 0, initSby: 5 },
    { sku: "RMT-006", name: "Payung Lipat Anti UV Otomatis", categoryId: catHome.id, unitId: uPcs.id, rackLocation: "C-06", minStock: 25, buyPrice: 48000, sellPrice: 95000, supplierId: supHome.id, initCkr: 64, initSby: 31 },

    // Makanan & Minuman (6)
    { sku: "MNM-001", name: "Air Mineral Botol 600ml (Karton 24)", categoryId: catFnb.id, unitId: uKarton.id, rackLocation: "D-01", minStock: 100, buyPrice: 44000, sellPrice: 62000, supplierId: supFnb.id, initCkr: 290, initSby: 180 },
    { sku: "MNM-002", name: "Kopi Susu Kaleng 240ml (Karton 24)", categoryId: catFnb.id, unitId: uKarton.id, rackLocation: "D-02", minStock: 60, buyPrice: 158000, sellPrice: 228000, supplierId: supFnb.id, initCkr: 135, initSby: 78 },
    { sku: "MNM-003", name: "Susu UHT Full Cream 1L (Karton 12)", categoryId: catFnb.id, unitId: uKarton.id, rackLocation: "D-03", minStock: 70, buyPrice: 186000, sellPrice: 245000, supplierId: supFnb.id, initCkr: 42, initSby: 20 },
    { sku: "MNM-004", name: "Teh Melati Kemasan Kotak (Karton 24)", categoryId: catFnb.id, unitId: uKarton.id, rackLocation: "D-04", minStock: 80, buyPrice: 74000, sellPrice: 108000, supplierId: supFnb.id, initCkr: 195, initSby: 110 },
    { sku: "MNM-005", name: "Biskuit Gandum Kaleng 400g", categoryId: catFnb.id, unitId: uPcs.id, rackLocation: "D-05", minStock: 40, buyPrice: 29000, sellPrice: 46000, supplierId: supFnb.id, initCkr: 90, initSby: 44 },
    { sku: "MNM-006", name: "Mi Instan Goreng (Karton 40 Bungkus)", categoryId: catFnb.id, unitId: uKarton.id, rackLocation: "D-06", minStock: 90, buyPrice: 106000, sellPrice: 132000, supplierId: supFnb.id, initCkr: 240, initSby: 145 },

    // Kebersihan & Perawatan (6)
    { sku: "KBR-001", name: "Tisu Wajah 2-Ply 250 Sheet (Pack 4)", categoryId: catClean.id, unitId: uPack.id, rackLocation: "E-01", minStock: 60, buyPrice: 34000, sellPrice: 52000, supplierId: supClean.id, initCkr: 155, initSby: 84 },
    { sku: "KBR-002", name: "Sabun Cuci Tangan Cair Refill 800ml", categoryId: catClean.id, unitId: uPcs.id, rackLocation: "E-02", minStock: 45, buyPrice: 22000, sellPrice: 37000, supplierId: supClean.id, initCkr: 30, initSby: 12 },
    { sku: "KBR-003", name: "Cairan Pembersih Lantai Sereh 1.6L", categoryId: catClean.id, unitId: uPcs.id, rackLocation: "E-03", minStock: 40, buyPrice: 26000, sellPrice: 43000, supplierId: supClean.id, initCkr: 88, initSby: 52 },
    { sku: "KBR-004", name: "Deterjen Cair Konsentrat 1.5L", categoryId: catClean.id, unitId: uPcs.id, rackLocation: "E-04", minStock: 35, buyPrice: 38000, sellPrice: 59000, supplierId: supClean.id, initCkr: 72, initSby: 36 },
    { sku: "KBR-005", name: "Kantong Sampah Hitam 90x120cm (Roll)", categoryId: catClean.id, unitId: uPack.id, rackLocation: "E-05", minStock: 50, buyPrice: 19000, sellPrice: 32000, supplierId: supClean.id, initCkr: 0, initSby: 0 },
    { sku: "KBR-006", name: "Disinfektan Semprot Serbaguna 500ml", categoryId: catClean.id, unitId: uPcs.id, rackLocation: "E-06", minStock: 30, buyPrice: 31000, sellPrice: 54000, supplierId: supClean.id, initCkr: 62, initSby: 29 },
  ];

  const insertedProducts = await db
    .insert(schema.products)
    .values(
      productSeeds.map((p, idx) => ({
        sku: p.sku,
        name: p.name,
        categoryId: p.categoryId,
        unitId: p.unitId,
        rackLocation: p.rackLocation,
        minStock: p.minStock,
        buyPrice: p.buyPrice,
        sellPrice: p.sellPrice,
        isActive: 1,
        createdAt: daysAgoIso(70 - (idx % 10)),
      }))
    )
    .returning();

  // 7. Seed 60 Transaksi Mutasi Stok yang Konsisten & Realistis
  // Lacak saldo berjalan per (productId, warehouseId) agar StockLevel = 100% hasil mutasi!
  const balances = new Map<string, number>();
  const keyOf = (pid: number, wid: number) => `${pid}:${wid}`;
  const addBal = (pid: number, wid: number, delta: number) => {
    const k = keyOf(pid, wid);
    balances.set(k, (balances.get(k) || 0) + delta);
  };

  const movementRows: Array<typeof schema.stockMovements.$inferInsert> = [];
  let seq = 1;

  // 30 transaksi IN awal (45-58 hari lalu) untuk mengisi saldo dasar
  for (let i = 0; i < insertedProducts.length; i++) {
    const prod = insertedProducts[i];
    const seed = productSeeds[i];
    const baseIn = Math.max(seed.initCkr + 15, 20);
    movementRows.push({
      type: "IN",
      productId: prod.id,
      warehouseId: whCikarang.id,
      qty: baseIn,
      referenceNo: `BM-2026-${String(seq++).padStart(4, "0")}`,
      reason: "Stok Awal / Pembelian",
      notes: "Penerimaan batch awal gudang pusat",
      supplierId: seed.supplierId,
      createdById: adminUser.id,
      createdAt: daysAgoIso(55 - (i % 12), 9),
    });
    addBal(prod.id, whCikarang.id, baseIn);
  }

  // 15 transaksi IN tambahan ke Surabaya (lewati idx 4 & 28 agar keduanya benar-benar Habis di semua gudang)
  const sbyIndices = [0, 1, 2, 3, 6, 7, 9, 10, 11, 13, 15, 18, 19, 21, 23];
  for (let i = 0; i < sbyIndices.length; i++) {
    const pIdx = sbyIndices[i];
    const prod = insertedProducts[pIdx];
    const seed = productSeeds[pIdx];
    const qtyIn = Math.max(seed.initSby + 10, 15);
    movementRows.push({
      type: "IN",
      productId: prod.id,
      warehouseId: whSurabaya.id,
      qty: qtyIn,
      referenceNo: `BM-2026-${String(seq++).padStart(4, "0")}`,
      reason: "Pembelian Pemasok",
      notes: "Pengisian stok rutin Gudang Cabang Surabaya",
      supplierId: seed.supplierId,
      createdById: staffUser.id,
      createdAt: daysAgoIso(36 - i, 10),
    });
    addBal(prod.id, whSurabaya.id, qtyIn);
  }

  // 12 transaksi OUT terbaru (1-14 hari lalu) — menyisakan beberapa barang tanpa mutasi keluar (slow-moving) & 2 barang habis!
  const outSpecs: Array<{
    idx: number;
    whId: number;
    qty: number;
    reason: string;
    daysAgo: number;
  }> = [
    { idx: 0, whId: whCikarang.id, qty: 15, reason: "Penjualan", daysAgo: 12 },
    { idx: 1, whId: whCikarang.id, qty: 20, reason: "Penjualan", daysAgo: 10 },
    { idx: 4, whId: whCikarang.id, qty: 20, reason: "Penjualan", daysAgo: 9 }, // jadi 0 (Habis)
    { idx: 6, whId: whCikarang.id, qty: 35, reason: "Penjualan", daysAgo: 8 },
    { idx: 8, whId: whCikarang.id, qty: 18, reason: "Pemakaian", daysAgo: 7 },
    { idx: 13, whId: whCikarang.id, qty: 16, reason: "Penjualan", daysAgo: 6 },
    { idx: 16, whId: whCikarang.id, qty: 20, reason: "Penjualan", daysAgo: 5 }, // jadi 0 (Habis di CKR)
    { idx: 18, whId: whCikarang.id, qty: 45, reason: "Penjualan", daysAgo: 4 },
    { idx: 20, whId: whCikarang.id, qty: 25, reason: "Penjualan", daysAgo: 3 },
    { idx: 25, whId: whCikarang.id, qty: 22, reason: "Pemakaian", daysAgo: 2 },
    { idx: 28, whId: whCikarang.id, qty: 20, reason: "Rusak", daysAgo: 1 }, // jadi 0 (Habis)
    { idx: 18, whId: whSurabaya.id, qty: 18, reason: "Penjualan", daysAgo: 1 },
  ];

  for (const spec of outSpecs) {
    const prod = insertedProducts[spec.idx];
    const current = balances.get(keyOf(prod.id, spec.whId)) || 0;
    const actualOut = Math.min(current, spec.qty);
    if (actualOut <= 0) continue;

    movementRows.push({
      type: "OUT",
      productId: prod.id,
      warehouseId: spec.whId,
      qty: actualOut,
      referenceNo: `BK-2026-${String(seq++).padStart(4, "0")}`,
      reason: spec.reason,
      notes: `Pengeluaran barang (${spec.reason.toLowerCase()})`,
      supplierId: null,
      createdById: spec.daysAgo % 2 === 0 ? staffUser.id : adminUser.id,
      createdAt: daysAgoIso(spec.daysAgo, 14),
    });
    addBal(prod.id, spec.whId, -actualOut);
  }

  // 3 transaksi ADJUSTMENT dari stok opname (total = 30 + 15 + 12 + 3 = 60 transaksi!)
  const adjSpecs = [
    { idx: 2, whId: whCikarang.id, delta: -4, daysAgo: 4, note: "Selisih hitung fisik opname bulanan" },
    { idx: 12, whId: whCikarang.id, delta: 3, daysAgo: 2, note: "Koreksi temuan stok cadangan rak C-01" },
    { idx: 24, whId: whCikarang.id, delta: -2, daysAgo: 1, note: "Kemasan sobek saat pengecekan fisik" },
  ];

  for (const adj of adjSpecs) {
    const prod = insertedProducts[adj.idx];
    movementRows.push({
      type: "ADJUSTMENT",
      productId: prod.id,
      warehouseId: adj.whId,
      qty: adj.delta,
      referenceNo: `OPN-2026-${String(seq++).padStart(4, "0")}`,
      reason: "Stok Opname",
      notes: adj.note,
      supplierId: null,
      createdById: adminUser.id,
      createdAt: daysAgoIso(adj.daysAgo, 16),
    });
    addBal(prod.id, adj.whId, adj.delta);
  }

  await db.insert(schema.stockMovements).values(movementRows);

  // 8. Sinkronkan StockLevel untuk semua (product, warehouse) berdasarkan saldo mutasi
  const levelRows: Array<typeof schema.stockLevels.$inferInsert> = [];
  for (const prod of insertedProducts) {
    for (const wh of [whCikarang, whSurabaya]) {
      const qty = Math.max(0, balances.get(keyOf(prod.id, wh.id)) || 0);
      levelRows.push({
        productId: prod.id,
        warehouseId: wh.id,
        qty,
        updatedAt: now,
      });
    }
  }
  await db.insert(schema.stockLevels).values(levelRows);

  // 9. Catat 1 riwayat StockOpname awal untuk referensi
  const [opname] = await db
    .insert(schema.stockOpnames)
    .values({
      opnameNo: "OPN-2026-0001",
      warehouseId: whCikarang.id,
      notes: "Stok opname rutin awal bulan Gudang Pusat Cikarang",
      createdById: adminUser.id,
      createdAt: daysAgoIso(1, 16),
    })
    .returning();

  await db.insert(schema.stockOpnameItems).values([
    {
      opnameId: opname.id,
      productId: insertedProducts[2].id,
      systemQty: (balances.get(keyOf(insertedProducts[2].id, whCikarang.id)) || 0) + 4,
      physicalQty: balances.get(keyOf(insertedProducts[2].id, whCikarang.id)) || 0,
      diffQty: -4,
    },
    {
      opnameId: opname.id,
      productId: insertedProducts[12].id,
      systemQty: (balances.get(keyOf(insertedProducts[12].id, whCikarang.id)) || 0) - 3,
      physicalQty: balances.get(keyOf(insertedProducts[12].id, whCikarang.id)) || 0,
      diffQty: 3,
    },
    {
      opnameId: opname.id,
      productId: insertedProducts[24].id,
      systemQty: (balances.get(keyOf(insertedProducts[24].id, whCikarang.id)) || 0) + 2,
      physicalQty: balances.get(keyOf(insertedProducts[24].id, whCikarang.id)) || 0,
      diffQty: -2,
    },
  ]);
}
