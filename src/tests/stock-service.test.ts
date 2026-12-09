import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { and, eq } from "drizzle-orm";
import { createIsolatedTestDb, type AppDatabase } from "@/db";
import * as schema from "@/db/schema";
import {
  recordStockIn,
  recordStockOut,
  applyStockOpname,
} from "@/lib/stock-service";
import { getStockStatus } from "@/lib/format";

describe("Logika Stok Transaksional", () => {
  let db: AppDatabase;
  let cleanup: () => void;
  let userId: number;
  let warehouseId: number;
  let supplierId: number;
  let prodA: number;
  let prodB: number;

  beforeEach(async () => {
    const setup = await createIsolatedTestDb();
    db = setup.db;
    cleanup = setup.cleanup;
    const now = new Date().toISOString();

    const [u] = await db
      .insert(schema.users)
      .values({
        name: "Admin Tes",
        email: "admin@tes.id",
        passwordHash: "hash",
        role: "ADMIN",
        isActive: 1,
        createdAt: now,
      })
      .returning();
    userId = u.id;

    const [w] = await db
      .insert(schema.warehouses)
      .values({
        code: "GDG-01",
        name: "Gudang Tes",
        address: "Bekasi",
        isActive: 1,
        createdAt: now,
      })
      .returning();
    warehouseId = w.id;

    const [c] = await db
      .insert(schema.categories)
      .values({ name: "Elektronik", createdAt: now })
      .returning();

    const [un] = await db
      .insert(schema.units)
      .values({ name: "Buah", symbol: "pcs", createdAt: now })
      .returning();

    const [sup] = await db
      .insert(schema.suppliers)
      .values({
        name: "PT Pemasok Tes",
        contactName: "Budi",
        phone: "08123456789",
        address: "Jakarta",
        createdAt: now,
      })
      .returning();
    supplierId = sup.id;

    const insertedProds = await db
      .insert(schema.products)
      .values([
        {
          sku: "TES-001",
          name: "Barang A",
          categoryId: c.id,
          unitId: un.id,
          rackLocation: "A-01",
          minStock: 10,
          buyPrice: 50000,
          sellPrice: 80000,
          isActive: 1,
          createdAt: now,
        },
        {
          sku: "TES-002",
          name: "Barang B",
          categoryId: c.id,
          unitId: un.id,
          rackLocation: "A-02",
          minStock: 5,
          buyPrice: 25000,
          sellPrice: 40000,
          isActive: 1,
          createdAt: now,
        },
      ])
      .returning();
    prodA = insertedProds[0].id;
    prodB = insertedProds[1].id;
  });

  afterEach(() => {
    cleanup?.();
  });

  it("Barang Masuk menambah saldo stok multi-baris dan mencatat mutasi IN", async () => {
    const movs = await recordStockIn(db, {
      warehouseId,
      supplierId,
      referenceNo: "BM-TES-001",
      notes: "Pengiriman perdana",
      createdById: userId,
      items: [
        { productId: prodA, qty: 25 },
        { productId: prodB, qty: 12 },
      ],
    });

    expect(movs).toHaveLength(2);
    expect(movs[0].type).toBe("IN");

    const [lvlA] = await db
      .select()
      .from(schema.stockLevels)
      .where(
        and(
          eq(schema.stockLevels.productId, prodA),
          eq(schema.stockLevels.warehouseId, warehouseId)
        )
      );
    const [lvlB] = await db
      .select()
      .from(schema.stockLevels)
      .where(
        and(
          eq(schema.stockLevels.productId, prodB),
          eq(schema.stockLevels.warehouseId, warehouseId)
        )
      );

    expect(lvlA.qty).toBe(25);
    expect(lvlB.qty).toBe(12);
  });

  it("Barang Keluar mengurangi stok dan mencatat mutasi OUT", async () => {
    await recordStockIn(db, {
      warehouseId,
      supplierId,
      referenceNo: "BM-TES-002",
      createdById: userId,
      items: [{ productId: prodA, qty: 30 }],
    });

    const outMovs = await recordStockOut(db, {
      warehouseId,
      reason: "Penjualan",
      referenceNo: "BK-TES-001",
      createdById: userId,
      items: [{ productId: prodA, qty: 12 }],
    });

    expect(outMovs).toHaveLength(1);
    expect(outMovs[0].type).toBe("OUT");
    expect(outMovs[0].reason).toBe("Penjualan");

    const [lvlA] = await db
      .select()
      .from(schema.stockLevels)
      .where(
        and(
          eq(schema.stockLevels.productId, prodA),
          eq(schema.stockLevels.warehouseId, warehouseId)
        )
      );
    expect(lvlA.qty).toBe(18);
  });

  it("Barang Keluar menolak transaksi dan rollback penuh jika stok tidak cukup", async () => {
    await recordStockIn(db, {
      warehouseId,
      supplierId,
      referenceNo: "BM-TES-003",
      createdById: userId,
      items: [
        { productId: prodA, qty: 10 },
        { productId: prodB, qty: 3 },
      ],
    });

    await expect(
      recordStockOut(db, {
        warehouseId,
        reason: "Penjualan",
        referenceNo: "BK-GAGAL-001",
        createdById: userId,
        items: [
          { productId: prodA, qty: 5 }, // cukup
          { productId: prodB, qty: 4 }, // kurang (tersedia 3)
        ],
      })
    ).rejects.toThrow(/Stok tidak mencukupi/);

    // Pastikan Barang A juga tidak ikut berkurang (atomik!)
    const [lvlA] = await db
      .select()
      .from(schema.stockLevels)
      .where(
        and(
          eq(schema.stockLevels.productId, prodA),
          eq(schema.stockLevels.warehouseId, warehouseId)
        )
      );
    expect(lvlA.qty).toBe(10);
  });

  it("Stok Opname menghitung selisih dan membuat transaksi ADJUSTMENT hanya untuk item berselisih", async () => {
    await recordStockIn(db, {
      warehouseId,
      supplierId,
      referenceNo: "BM-TES-004",
      createdById: userId,
      items: [
        { productId: prodA, qty: 20 },
        { productId: prodB, qty: 10 },
      ],
    });

    const opnameRes = await applyStockOpname(db, {
      warehouseId,
      notes: "Opname akhir bulan",
      createdById: userId,
      items: [
        { productId: prodA, physicalQty: 17 }, // selisih -3
        { productId: prodB, physicalQty: 10 }, // selisih 0 (tidak buat mutasi)
      ],
    });

    expect(opnameRes.adjustedCount).toBe(1);
    expect(opnameRes.items).toHaveLength(2);
    expect(opnameRes.items[0].diffQty).toBe(-3);
    expect(opnameRes.items[1].diffQty).toBe(0);

    const [lvlA] = await db
      .select()
      .from(schema.stockLevels)
      .where(
        and(
          eq(schema.stockLevels.productId, prodA),
          eq(schema.stockLevels.warehouseId, warehouseId)
        )
      );
    expect(lvlA.qty).toBe(17);

    const adjMovements = await db
      .select()
      .from(schema.stockMovements)
      .where(eq(schema.stockMovements.type, "ADJUSTMENT"));

    expect(adjMovements).toHaveLength(1);
    expect(adjMovements[0].qty).toBe(-3);
    expect(adjMovements[0].productId).toBe(prodA);
  });

  it("Menentukan status stok dengan tepat (Habis, Menipis, Aman)", () => {
    expect(getStockStatus(0, 10)).toBe("HABIS");
    expect(getStockStatus(10, 10)).toBe("MENIPIS");
    expect(getStockStatus(5, 10)).toBe("MENIPIS");
    expect(getStockStatus(11, 10)).toBe("AMAN");
  });
});
