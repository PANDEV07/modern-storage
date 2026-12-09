import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import { createIsolatedTestDb, type AppDatabase } from "@/db";
import * as schema from "@/db/schema";
import {
  buildImportTemplateBuffer,
  executeProductImport,
  parseImportBuffer,
} from "@/lib/excel-import";

describe("Import & Template Excel (.xlsx / .csv)", () => {
  let db: AppDatabase;
  let cleanup: () => void;
  let adminId: number;

  beforeEach(async () => {
    const setup = await createIsolatedTestDb();
    db = setup.db;
    cleanup = setup.cleanup;
    const now = new Date().toISOString();

    const [u] = await db
      .insert(schema.users)
      .values({
        name: "Admin Import",
        email: "admin@import.id",
        passwordHash: "hash",
        role: "ADMIN",
        isActive: 1,
        createdAt: now,
      })
      .returning();
    adminId = u.id;

    await db.insert(schema.warehouses).values([
      {
        code: "GDG-CKR",
        name: "Gudang Pusat Cikarang",
        address: "Bekasi",
        isActive: 1,
        createdAt: now,
      },
      {
        code: "GDG-SBY",
        name: "Gudang Cabang Surabaya",
        address: "Surabaya",
        isActive: 1,
        createdAt: now,
      },
    ]);
  });

  afterEach(() => {
    cleanup?.();
  });

  it("Template .xlsx dapat dibuat, di-parse kembali, dan diimpor beserta stok awal via StockMovement", async () => {
    const templateBuf = await buildImportTemplateBuffer();
    const parsed = await parseImportBuffer(
      templateBuf,
      "template-import-barang.xlsx"
    );

    expect(parsed).toHaveLength(2);
    expect(parsed[0].errors).toHaveLength(0);
    expect(parsed[0].sku).toBe("ELK-101");
    expect(parsed[0].initialStock).toBe(40);

    const summary = await executeProductImport(db, parsed, adminId);
    expect(summary.createdCount).toBe(2);
    expect(summary.updatedCount).toBe(0);
    expect(summary.stockMovementsCount).toBe(2);

    const prods = await db.select().from(schema.products);
    expect(prods).toHaveLength(2);

    const movs = await db
      .select()
      .from(schema.stockMovements)
      .where(eq(schema.stockMovements.reason, "Import Excel"));
    expect(movs).toHaveLength(2);
    expect(movs[0].type).toBe("IN");

    // Re-import file yang sama -> memperbarui 2 SKU yang sudah ada
    const summary2 = await executeProductImport(db, parsed, adminId);
    expect(summary2.createdCount).toBe(0);
    expect(summary2.updatedCount).toBe(2);
  });

  it("CSV berpemisah titik koma (;) khas Excel Indonesia ter-parse dan menolak SKU duplikat", async () => {
    const csv = [
      "Kode SKU;Nama Barang;Kategori;Satuan;Lokasi Rak;Stok Minimum;Harga Beli;Harga Jual;Stok Awal;Kode Gudang",
      "CSV-001;Kabel HDMI 2m;Elektronik;pcs;A-09;10;45000;89000;25;GDG-CKR",
      "CSV-001;Duplikat SKU;Elektronik;pcs;A-10;5;10000;20000;0;GDG-CKR",
    ].join("\n");

    const parsed = await parseImportBuffer(
      Buffer.from(csv, "utf-8"),
      "daftar-barang.csv"
    );

    expect(parsed).toHaveLength(2);
    expect(parsed[0].errors).toHaveLength(0);
    expect(parsed[0].buyPrice).toBe(45000);
    expect(parsed[1].errors.some((e) => e.includes("duplikat"))).toBe(true);
  });
});
