import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import {
  categories,
  products,
  stockLevels,
  stockMovements,
  units,
  users,
  warehouses,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { csvEscape, formatDateTimeID, getStockStatus } from "@/lib/format";
import { buildExcelExportBuffer } from "@/lib/excel-import";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";
    const whParam = searchParams.get("warehouseId") || "all";
    const warehouseFilter = whParam !== "all" ? Number(whParam) : null;
    const format = searchParams.get("format");
    const tab = searchParams.get("tab") || "mutasi";

    const db = await getDb();
    const [
      allWarehouses,
      allProducts,
      allLevels,
      allMovements,
      allCategories,
      allUnits,
      allUsers,
    ] = await Promise.all([
      db.select().from(warehouses),
      db.select().from(products),
      db.select().from(stockLevels),
      db
        .select()
        .from(stockMovements)
        .orderBy(desc(stockMovements.createdAt)),
      db.select().from(categories),
      db.select().from(units),
      db.select().from(users),
    ]);

    const whMap = new Map(allWarehouses.map((w) => [w.id, w.name]));
    const prodMap = new Map(allProducts.map((p) => [p.id, p]));
    const catMap = new Map(allCategories.map((c) => [c.id, c.name]));
    const unitMap = new Map(allUnits.map((u) => [u.id, u.symbol]));
    const userMap = new Map(allUsers.map((u) => [u.id, u.name]));

    const startIso = startDate ? `${startDate}T00:00:00+07:00` : null;
    const endIso = endDate ? `${endDate}T23:59:59+07:00` : null;
    const startMs = startIso ? new Date(startIso).getTime() : null;
    const endMs = endIso ? new Date(endIso).getTime() : null;

    // 1. Mutasi Stok per Periode
    const mutasi = allMovements
      .filter((m) => {
        if (warehouseFilter && m.warehouseId !== warehouseFilter) return false;
        const ts = new Date(m.createdAt).getTime();
        if (startMs && ts < startMs) return false;
        if (endMs && ts > endMs) return false;
        return true;
      })
      .map((m) => {
        const prod = prodMap.get(m.productId);
        return {
          id: m.id,
          createdAt: m.createdAt,
          referenceNo: m.referenceNo,
          type: m.type,
          sku: prod?.sku || "-",
          productName: prod?.name || "-",
          unitSymbol: prod ? unitMap.get(prod.unitId) || "pcs" : "pcs",
          warehouseName: whMap.get(m.warehouseId) || "-",
          qty: m.qty,
          reason: m.reason,
          notes: m.notes,
          createdByName: userMap.get(m.createdById) || "-",
        };
      });

    let totalMasuk = 0;
    let totalKeluar = 0;
    let totalPenyesuaian = 0;
    for (const m of mutasi) {
      if (m.type === "IN") totalMasuk += m.qty;
      else if (m.type === "OUT") totalKeluar += m.qty;
      else totalPenyesuaian += m.qty;
    }

    // 2. Nilai Persediaan
    const qtyByProd = new Map<number, number>();
    for (const lvl of allLevels) {
      if (warehouseFilter && lvl.warehouseId !== warehouseFilter) continue;
      qtyByProd.set(lvl.productId, (qtyByProd.get(lvl.productId) || 0) + lvl.qty);
    }

    const persediaan = allProducts
      .filter((p) => p.isActive === 1)
      .map((p) => {
        const qty = qtyByProd.get(p.id) || 0;
        const nilaiBeli = qty * p.buyPrice;
        const nilaiJual = qty * p.sellPrice;
        return {
          id: p.id,
          sku: p.sku,
          name: p.name,
          categoryName: catMap.get(p.categoryId) || "-",
          unitSymbol: unitMap.get(p.unitId) || "pcs",
          qty,
          minStock: p.minStock,
          status: getStockStatus(qty, p.minStock),
          buyPrice: p.buyPrice,
          sellPrice: p.sellPrice,
          nilaiBeli,
          nilaiJual,
        };
      })
      .sort((a, b) => b.nilaiBeli - a.nilaiBeli);

    const totalNilaiBeli = persediaan.reduce((s, x) => s + x.nilaiBeli, 0);
    const totalNilaiJual = persediaan.reduce((s, x) => s + x.nilaiJual, 0);

    // 3. Slow-Moving (stok > 0, minim/tanpa transaksi OUT dalam 30 hari terakhir)
    const nowMs = Date.now();
    const thirtyDaysAgoMs = nowMs - 30 * 24 * 60 * 60 * 1000;
    const out30ByProd = new Map<number, number>();
    const lastOutByProd = new Map<number, string>();

    for (const m of allMovements) {
      if (m.type !== "OUT") continue;
      if (warehouseFilter && m.warehouseId !== warehouseFilter) continue;
      if (!lastOutByProd.has(m.productId)) {
        lastOutByProd.set(m.productId, m.createdAt);
      }
      if (new Date(m.createdAt).getTime() >= thirtyDaysAgoMs) {
        out30ByProd.set(
          m.productId,
          (out30ByProd.get(m.productId) || 0) + m.qty
        );
      }
    }

    const slowMoving = persediaan
      .filter((p) => p.qty > 0 && (out30ByProd.get(p.id) || 0) === 0)
      .map((p) => {
        const lastOut = lastOutByProd.get(p.id) || null;
        return {
          ...p,
          keluar30Hari: out30ByProd.get(p.id) || 0,
          terakhirKeluar: lastOut,
        };
      })
      .sort((a, b) => b.nilaiBeli - a.nilaiBeli);

    if (format === "xlsx") {
      if (tab === "persediaan") {
        const buf = await buildExcelExportBuffer(
          "Nilai Persediaan",
          [
            { header: "Kode SKU", key: "sku", width: 15 },
            { header: "Nama Barang", key: "name", width: 36 },
            { header: "Kategori", key: "categoryName", width: 22 },
            { header: "Stok", key: "qty", width: 12, numFmt: "#,##0" },
            { header: "Satuan", key: "unitSymbol", width: 10 },
            { header: "Harga Beli (Rp)", key: "buyPrice", width: 16, numFmt: "#,##0" },
            { header: "Nilai Beli (Rp)", key: "nilaiBeli", width: 18, numFmt: "#,##0" },
            { header: "Harga Jual (Rp)", key: "sellPrice", width: 16, numFmt: "#,##0" },
            { header: "Nilai Jual (Rp)", key: "nilaiJual", width: 18, numFmt: "#,##0" },
          ],
          persediaan.map((p) => ({
            sku: p.sku,
            name: p.name,
            categoryName: p.categoryName,
            qty: p.qty,
            unitSymbol: p.unitSymbol,
            buyPrice: p.buyPrice,
            nilaiBeli: p.nilaiBeli,
            sellPrice: p.sellPrice,
            nilaiJual: p.nilaiJual,
          }))
        );
        return new NextResponse(new Uint8Array(buf), {
          headers: {
            "Content-Type":
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": `attachment; filename="laporan-nilai-persediaan-${new Date().toISOString().slice(0, 10)}.xlsx"`,
          },
        });
      }

      if (tab === "slow-moving") {
        const buf = await buildExcelExportBuffer(
          "Slow Moving",
          [
            { header: "Kode SKU", key: "sku", width: 15 },
            { header: "Nama Barang", key: "name", width: 36 },
            { header: "Kategori", key: "categoryName", width: 22 },
            { header: "Stok Mengendap", key: "qty", width: 16, numFmt: "#,##0" },
            { header: "Keluar 30 Hari", key: "keluar30Hari", width: 15, numFmt: "#,##0" },
            { header: "Terakhir Keluar", key: "terakhirKeluar", width: 22 },
            { header: "Nilai Tertahan (Rp)", key: "nilaiBeli", width: 20, numFmt: "#,##0" },
          ],
          slowMoving.map((p) => ({
            sku: p.sku,
            name: p.name,
            categoryName: p.categoryName,
            qty: p.qty,
            keluar30Hari: p.keluar30Hari,
            terakhirKeluar: p.terakhirKeluar
              ? formatDateTimeID(p.terakhirKeluar)
              : "Belum pernah keluar",
            nilaiBeli: p.nilaiBeli,
          }))
        );
        return new NextResponse(new Uint8Array(buf), {
          headers: {
            "Content-Type":
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": `attachment; filename="laporan-slow-moving-${new Date().toISOString().slice(0, 10)}.xlsx"`,
          },
        });
      }

      const buf = await buildExcelExportBuffer(
        "Mutasi Stok",
        [
          { header: "Tanggal", key: "tanggal", width: 22 },
          { header: "No. Dokumen", key: "referenceNo", width: 18 },
          { header: "Jenis", key: "jenis", width: 15 },
          { header: "Kode SKU", key: "sku", width: 14 },
          { header: "Nama Barang", key: "productName", width: 34 },
          { header: "Gudang", key: "warehouseName", width: 24 },
          { header: "Jumlah", key: "qty", width: 12, numFmt: "#,##0" },
          { header: "Alasan", key: "reason", width: 18 },
          { header: "Petugas", key: "createdByName", width: 18 },
          { header: "Catatan", key: "notes", width: 32 },
        ],
        mutasi.map((m) => ({
          tanggal: formatDateTimeID(m.createdAt),
          referenceNo: m.referenceNo,
          jenis:
            m.type === "IN"
              ? "Barang Masuk"
              : m.type === "OUT"
                ? "Barang Keluar"
                : "Stok Opname",
          sku: m.sku,
          productName: m.productName,
          warehouseName: m.warehouseName,
          qty: m.qty,
          reason: m.reason,
          createdByName: m.createdByName,
          notes: m.notes,
        }))
      );
      return new NextResponse(new Uint8Array(buf), {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="laporan-mutasi-stok-${new Date().toISOString().slice(0, 10)}.xlsx"`,
        },
      });
    }

    if (format === "csv") {
      if (tab === "persediaan") {
        const header = [
          "Kode SKU",
          "Nama Barang",
          "Kategori",
          "Stok",
          "Satuan",
          "Harga Beli (Rp)",
          "Nilai Beli (Rp)",
          "Harga Jual (Rp)",
          "Nilai Jual (Rp)",
        ].join(",");
        const rows = persediaan.map((p) =>
          [
            csvEscape(p.sku),
            csvEscape(p.name),
            csvEscape(p.categoryName),
            csvEscape(p.qty),
            csvEscape(p.unitSymbol),
            csvEscape(p.buyPrice),
            csvEscape(p.nilaiBeli),
            csvEscape(p.sellPrice),
            csvEscape(p.nilaiJual),
          ].join(",")
        );
        return new NextResponse([header, ...rows].join("\n"), {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="laporan-nilai-persediaan-${new Date().toISOString().slice(0, 10)}.csv"`,
          },
        });
      }

      if (tab === "slow-moving") {
        const header = [
          "Kode SKU",
          "Nama Barang",
          "Kategori",
          "Stok Tersedia",
          "Keluar 30 Hari",
          "Terakhir Keluar",
          "Nilai Tertahan (Rp)",
        ].join(",");
        const rows = slowMoving.map((p) =>
          [
            csvEscape(p.sku),
            csvEscape(p.name),
            csvEscape(p.categoryName),
            csvEscape(p.qty),
            csvEscape(p.keluar30Hari),
            csvEscape(
              p.terakhirKeluar
                ? formatDateTimeID(p.terakhirKeluar)
                : "Belum pernah keluar"
            ),
            csvEscape(p.nilaiBeli),
          ].join(",")
        );
        return new NextResponse([header, ...rows].join("\n"), {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="laporan-slow-moving-${new Date().toISOString().slice(0, 10)}.csv"`,
          },
        });
      }

      const header = [
        "Tanggal",
        "No. Dokumen",
        "Jenis",
        "Kode SKU",
        "Nama Barang",
        "Gudang",
        "Jumlah",
        "Alasan",
        "Petugas",
        "Catatan",
      ].join(",");
      const rows = mutasi.map((m) =>
        [
          csvEscape(formatDateTimeID(m.createdAt)),
          csvEscape(m.referenceNo),
          csvEscape(
            m.type === "IN"
              ? "Barang Masuk"
              : m.type === "OUT"
                ? "Barang Keluar"
                : "Stok Opname"
          ),
          csvEscape(m.sku),
          csvEscape(m.productName),
          csvEscape(m.warehouseName),
          csvEscape(m.qty),
          csvEscape(m.reason),
          csvEscape(m.createdByName),
          csvEscape(m.notes),
        ].join(",")
      );
      return new NextResponse([header, ...rows].join("\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="laporan-mutasi-stok-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    }

    return NextResponse.json({
      warehouses: allWarehouses.filter((w) => w.isActive === 1),
      summary: {
        totalMutasi: mutasi.length,
        totalMasuk,
        totalKeluar,
        totalPenyesuaian,
        totalNilaiBeli,
        totalNilaiJual,
        jumlahSlowMoving: slowMoving.length,
      },
      mutasi,
      persediaan,
      slowMoving,
    });
  } catch (error) {
    console.error("Laporan GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat laporan" },
      { status: 500 }
    );
  }
}
