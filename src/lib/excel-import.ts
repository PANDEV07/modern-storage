import ExcelJS from "exceljs";
import { and, eq } from "drizzle-orm";
import { metric } from "@vercel/functions";
import type { AppDatabase } from "@/db";
import {
  categories,
  products,
  stockLevels,
  stockMovements,
  units,
  warehouses,
} from "@/db/schema";
import { generateDocNumber } from "@/lib/format";

export interface ParsedImportRow {
  rowNumber: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  rackLocation: string;
  minStock: number;
  buyPrice: number;
  sellPrice: number;
  initialStock: number;
  warehouseCode: string;
  isActive: boolean;
  errors: string[];
}

export interface ImportSummary {
  createdCount: number;
  updatedCount: number;
  stockMovementsCount: number;
  referenceNo: string;
}

function normalizeHeader(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function parseIntClean(val: unknown, fallback = 0): number {
  if (typeof val === "number" && Number.isFinite(val)) {
    return Math.round(val);
  }
  const str = String(val ?? "")
    .replace(/rp/gi, "")
    .replace(/\./g, "")
    .replace(/,/g, "")
    .trim();
  if (!str) return fallback;
  const num = Number(str);
  return Number.isFinite(num) ? Math.round(num) : NaN;
}

function parseBoolClean(val: unknown): boolean {
  const s = String(val ?? "ya")
    .trim()
    .toLowerCase();
  if (!s) return true;
  if (["tidak", "nonaktif", "false", "0", "no", "n"].includes(s)) return false;
  return true;
}

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "object" && "text" in (val as Record<string, unknown>)) {
    return String((val as { text?: unknown }).text ?? "").trim();
  }
  if (
    typeof val === "object" &&
    "result" in (val as Record<string, unknown>)
  ) {
    return String((val as { result?: unknown }).result ?? "").trim();
  }
  return String(val).trim();
}

function parseCsvMatrix(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/)[0] || "";
  // Excel Indonesia sering memakai titik koma (;) sebagai pemisah CSV
  const delimiter =
    (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length
      ? ";"
      : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }
  return rows;
}

function mapRawRows(matrix: unknown[][]): ParsedImportRow[] {
  if (matrix.length < 2) {
    throw new Error(
      "File tidak memiliki data. Pastikan baris pertama adalah judul kolom dan minimal ada 1 baris data."
    );
  }

  const headers = matrix[0].map((h) => normalizeHeader(cellToString(h)));
  const colIndex = (candidates: string[]): number => {
    for (const c of candidates) {
      const idx = headers.indexOf(c);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const iSku = colIndex(["kode sku", "sku", "kode barang", "kode"]);
  const iName = colIndex(["nama barang", "nama", "nama produk", "barang"]);
  const iCat = colIndex(["kategori", "category"]);
  const iUnit = colIndex(["satuan", "unit"]);
  const iRack = colIndex(["lokasi rak", "rak", "bin", "lokasi"]);
  const iMin = colIndex(["stok minimum", "min stok", "stok min", "minimum"]);
  const iBuy = colIndex(["harga beli", "harga beli rp", "harga modal", "beli"]);
  const iSell = colIndex(["harga jual", "harga jual rp", "jual"]);
  const iInit = colIndex(["stok awal", "qty awal", "jumlah awal", "stok"]);
  const iWh = colIndex(["kode gudang", "gudang awal", "gudang"]);
  const iAct = colIndex(["status aktif", "aktif", "status"]);

  if (iSku === -1 || iName === -1) {
    throw new Error(
      'Kolom wajib "Kode SKU" dan "Nama Barang" tidak ditemukan. Unduh template Excel untuk melihat format yang benar.'
    );
  }

  const seenSkus = new Set<string>();
  const parsed: ParsedImportRow[] = [];

  for (let r = 1; r < matrix.length; r++) {
    const rawRow = matrix[r];
    if (!rawRow || rawRow.every((c) => cellToString(c) === "")) continue;

    const sku = cellToString(rawRow[iSku]).toUpperCase();
    const name = cellToString(rawRow[iName]);
    const category =
      iCat !== -1 ? cellToString(rawRow[iCat]) || "Umum" : "Umum";
    const unit = iUnit !== -1 ? cellToString(rawRow[iUnit]) || "pcs" : "pcs";
    const rackLocation =
      iRack !== -1 ? cellToString(rawRow[iRack]).toUpperCase() || "A-01" : "A-01";
    const minStock = iMin !== -1 ? parseIntClean(rawRow[iMin], 10) : 10;
    const buyPrice = iBuy !== -1 ? parseIntClean(rawRow[iBuy], 0) : 0;
    const sellPrice = iSell !== -1 ? parseIntClean(rawRow[iSell], 0) : 0;
    const initialStock = iInit !== -1 ? parseIntClean(rawRow[iInit], 0) : 0;
    const warehouseCode =
      iWh !== -1 ? cellToString(rawRow[iWh]).toUpperCase() : "";
    const isActive = iAct !== -1 ? parseBoolClean(rawRow[iAct]) : true;

    const errors: string[] = [];
    if (sku.length < 2) errors.push("Kode SKU minimal 2 karakter");
    if (seenSkus.has(sku)) errors.push(`SKU ${sku} duplikat di dalam file`);
    if (sku) seenSkus.add(sku);
    if (name.length < 2) errors.push("Nama barang minimal 2 karakter");
    if (Number.isNaN(minStock) || minStock < 0)
      errors.push("Stok minimum harus angka >= 0");
    if (Number.isNaN(buyPrice) || buyPrice < 0)
      errors.push("Harga beli harus angka >= 0");
    if (Number.isNaN(sellPrice) || sellPrice < 0)
      errors.push("Harga jual harus angka >= 0");
    if (Number.isNaN(initialStock) || initialStock < 0)
      errors.push("Stok awal harus angka >= 0");

    parsed.push({
      rowNumber: r + 1,
      sku,
      name,
      category,
      unit,
      rackLocation,
      minStock: Number.isNaN(minStock) ? 0 : minStock,
      buyPrice: Number.isNaN(buyPrice) ? 0 : buyPrice,
      sellPrice: Number.isNaN(sellPrice) ? 0 : sellPrice,
      initialStock: Number.isNaN(initialStock) ? 0 : initialStock,
      warehouseCode,
      isActive,
      errors,
    });
  }

  return parsed;
}

export async function parseImportBuffer(
  buffer: Buffer,
  filename: string
): Promise<ParsedImportRow[]> {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
    const matrix = parseCsvMatrix(buffer.toString("utf-8"));
    return mapRawRows(matrix);
  }

  if (lower.endsWith(".xlsx")) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    const sheet = wb.worksheets[0];
    if (!sheet) {
      throw new Error("File Excel tidak memiliki lembar kerja (worksheet).");
    }

    const matrix: unknown[][] = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const vals = Array.isArray(row.values) ? row.values.slice(1) : [];
      matrix.push(vals);
    });
    return mapRawRows(matrix);
  }

  throw new Error("Format file tidak didukung. Gunakan file Excel (.xlsx) atau CSV (.csv).");
}

export async function executeProductImport(
  db: AppDatabase,
  rows: ParsedImportRow[],
  createdById: number
): Promise<ImportSummary> {
  const validRows = rows.filter((r) => r.errors.length === 0);
  if (validRows.length === 0) {
    throw new Error("Tidak ada baris valid untuk diimpor.");
  }

  const now = new Date().toISOString();
  const referenceNo = generateDocNumber("IMP");

  const summary = await db.transaction(async (tx) => {
    const [allCats, allUnits, allWarehouses, allProducts] = await Promise.all([
      tx.select().from(categories),
      tx.select().from(units),
      tx.select().from(warehouses),
      tx.select().from(products),
    ]);

    const catByLower = new Map(
      allCats.map((c) => [c.name.trim().toLowerCase(), c.id])
    );
    const unitByLower = new Map<string, number>();
    for (const u of allUnits) {
      unitByLower.set(u.name.trim().toLowerCase(), u.id);
      unitByLower.set(u.symbol.trim().toLowerCase(), u.id);
    }

    const activeWhs = allWarehouses.filter((w) => w.isActive === 1);
    const defaultWh = activeWhs[0] || allWarehouses[0];
    if (!defaultWh) {
      throw new Error("Belum ada gudang terdaftar di sistem.");
    }
    const whByKey = new Map<string, number>();
    for (const w of allWarehouses) {
      whByKey.set(w.code.trim().toUpperCase(), w.id);
      whByKey.set(w.name.trim().toUpperCase(), w.id);
    }

    const prodBySku = new Map(allProducts.map((p) => [p.sku.toUpperCase(), p]));

    let createdCount = 0;
    let updatedCount = 0;
    let stockMovementsCount = 0;

    for (const row of validRows) {
      // Pastikan kategori ada
      const catKey = row.category.trim().toLowerCase();
      let categoryId = catByLower.get(catKey);
      if (!categoryId) {
        const [newCat] = await tx
          .insert(categories)
          .values({ name: row.category.trim(), createdAt: now })
          .returning();
        categoryId = newCat.id;
        catByLower.set(catKey, categoryId);
      }

      // Pastikan satuan ada
      const unitKey = row.unit.trim().toLowerCase();
      let unitId = unitByLower.get(unitKey);
      if (!unitId) {
        const [newUnit] = await tx
          .insert(units)
          .values({
            name: row.unit.trim(),
            symbol: row.unit.trim().toLowerCase().slice(0, 12),
            createdAt: now,
          })
          .returning();
        unitId = newUnit.id;
        unitByLower.set(unitKey, unitId);
      }

      const existing = prodBySku.get(row.sku);
      let productId: number;

      if (existing) {
        await tx
          .update(products)
          .set({
            name: row.name,
            categoryId,
            unitId,
            rackLocation: row.rackLocation,
            minStock: row.minStock,
            buyPrice: row.buyPrice,
            sellPrice: row.sellPrice,
            isActive: row.isActive ? 1 : 0,
          })
          .where(eq(products.id, existing.id));
        productId = existing.id;
        updatedCount += 1;
      } else {
        const [created] = await tx
          .insert(products)
          .values({
            sku: row.sku,
            name: row.name,
            categoryId,
            unitId,
            rackLocation: row.rackLocation,
            minStock: row.minStock,
            buyPrice: row.buyPrice,
            sellPrice: row.sellPrice,
            isActive: row.isActive ? 1 : 0,
            createdAt: now,
          })
          .returning();
        productId = created.id;
        prodBySku.set(row.sku, created);
        createdCount += 1;
      }

      // Jika kolom Stok Awal > 0, catat lewat StockMovement bertipe IN secara transaksional
      if (row.initialStock > 0) {
        const targetWhId =
          (row.warehouseCode ? whByKey.get(row.warehouseCode) : undefined) ||
          defaultWh.id;

        const [lvl] = await tx
          .select()
          .from(stockLevels)
          .where(
            and(
              eq(stockLevels.productId, productId),
              eq(stockLevels.warehouseId, targetWhId)
            )
          )
          .limit(1);

        if (lvl) {
          await tx
            .update(stockLevels)
            .set({ qty: lvl.qty + row.initialStock, updatedAt: now })
            .where(eq(stockLevels.id, lvl.id));
        } else {
          await tx.insert(stockLevels).values({
            productId,
            warehouseId: targetWhId,
            qty: row.initialStock,
            updatedAt: now,
          });
        }

        await tx.insert(stockMovements).values({
          type: "IN",
          productId,
          warehouseId: targetWhId,
          qty: row.initialStock,
          referenceNo,
          reason: "Import Excel",
          notes: `Stok awal dari import Excel (${row.sku})`,
          supplierId: null,
          createdById,
          createdAt: now,
        });
        stockMovementsCount += 1;
      }
    }

    return {
      createdCount,
      updatedCount,
      stockMovementsCount,
      referenceNo,
    };
  });

  metric("inventory.products.imported", validRows.length, { outcome: "success" });
  return summary;
}

export async function buildImportTemplateBuffer(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Sistem Manajemen Stok";
  wb.created = new Date();

  const sheet = wb.addWorksheet("Data Barang");
  sheet.columns = [
    { header: "Kode SKU", key: "sku", width: 15 },
    { header: "Nama Barang", key: "name", width: 36 },
    { header: "Kategori", key: "category", width: 24 },
    { header: "Satuan", key: "unit", width: 12 },
    { header: "Lokasi Rak", key: "rackLocation", width: 14 },
    { header: "Stok Minimum", key: "minStock", width: 15 },
    { header: "Harga Beli", key: "buyPrice", width: 16 },
    { header: "Harga Jual", key: "sellPrice", width: 16 },
    { header: "Stok Awal", key: "initialStock", width: 14 },
    { header: "Kode Gudang", key: "warehouseCode", width: 15 },
    { header: "Status Aktif", key: "isActive", width: 14 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FF1D2430" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF0F0EB" },
  };
  headerRow.alignment = { vertical: "middle" };
  headerRow.height = 24;

  sheet.addRows([
    {
      sku: "ELK-101",
      name: "Powerbank Fast Charging 20000mAh",
      category: "Elektronik",
      unit: "unit",
      rackLocation: "A-07",
      minStock: 15,
      buyPrice: 215000,
      sellPrice: 369000,
      initialStock: 40,
      warehouseCode: "GDG-CKR",
      isActive: "Ya",
    },
    {
      sku: "ATK-101",
      name: "Binder Clip No. 155 (Kotak Isi 12)",
      category: "Perlengkapan Kantor",
      unit: "box",
      rackLocation: "B-07",
      minStock: 30,
      buyPrice: 11000,
      sellPrice: 19000,
      initialStock: 60,
      warehouseCode: "GDG-SBY",
      isActive: "Ya",
    },
  ]);

  sheet.getColumn("buyPrice").numFmt = "#,##0";
  sheet.getColumn("sellPrice").numFmt = "#,##0";

  const guide = wb.addWorksheet("Panduan");
  guide.columns = [
    { header: "Kolom", key: "col", width: 20 },
    { header: "Wajib?", key: "req", width: 12 },
    { header: "Keterangan", key: "desc", width: 64 },
  ];
  guide.getRow(1).font = { bold: true };
  guide.addRows([
    { col: "Kode SKU", req: "Wajib", desc: "Kode unik barang. Jika SKU sudah ada di sistem, data barang akan diperbarui." },
    { col: "Nama Barang", req: "Wajib", desc: "Nama lengkap barang." },
    { col: "Kategori", req: "Opsional", desc: "Nama kategori. Jika belum ada, sistem akan membuatnya otomatis." },
    { col: "Satuan", req: "Opsional", desc: "Simbol atau nama satuan (pcs, box, karton, unit, rim, pack)." },
    { col: "Lokasi Rak", req: "Opsional", desc: "Kode lokasi rak penyimpanan, contoh A-01." },
    { col: "Stok Minimum", req: "Opsional", desc: "Batas peringatan stok menipis (angka >= 0)." },
    { col: "Harga Beli", req: "Opsional", desc: "Harga modal per satuan dalam Rupiah (tanpa titik/Rp)." },
    { col: "Harga Jual", req: "Opsional", desc: "Harga jual retail per satuan dalam Rupiah." },
    { col: "Stok Awal", req: "Opsional", desc: "Jika > 0, otomatis dicatat sebagai transaksi Barang Masuk (Import Excel)." },
    { col: "Kode Gudang", req: "Opsional", desc: "Kode gudang tujuan Stok Awal (contoh: GDG-CKR atau GDG-SBY)." },
    { col: "Status Aktif", req: "Opsional", desc: "Isi 'Ya' atau 'Tidak' (bawaan: Ya)." },
  ]);

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

export async function buildExcelExportBuffer(
  sheetName: string,
  columns: Array<{ header: string; key: string; width: number; numFmt?: string }>,
  rows: Array<Record<string, string | number>>
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Sistem Manajemen Stok";
  wb.created = new Date();

  const sheet = wb.addWorksheet(sheetName);
  sheet.columns = columns.map((c) => ({
    header: c.header,
    key: c.key,
    width: c.width,
  }));

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FF1D2430" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF0F0EB" },
  };
  headerRow.height = 24;

  sheet.addRows(rows);

  for (const col of columns) {
    if (col.numFmt) {
      sheet.getColumn(col.key).numFmt = col.numFmt;
    }
  }

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}
