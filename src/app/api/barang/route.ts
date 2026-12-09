import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getDb } from "@/db";
import {
  categories,
  products,
  stockLevels,
  units,
  warehouses,
} from "@/db/schema";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { csvEscape, getStockStatus } from "@/lib/format";
import { buildExcelExportBuffer } from "@/lib/excel-import";
import { productSchema } from "@/lib/validators";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const categoryIdParam = searchParams.get("categoryId") || "all";
    const warehouseIdParam = searchParams.get("warehouseId") || "all";
    const sortBy = searchParams.get("sortBy") || "sku";
    const sortDir = searchParams.get("sortDir") === "desc" ? "desc" : "asc";
    const page = Math.max(1, Number(searchParams.get("page") || "1"));
    const pageSize = Math.min(
      100,
      Math.max(1, Number(searchParams.get("pageSize") || "10"))
    );
    const allMode = searchParams.get("all") === "1";
    const format = searchParams.get("format");

    const db = await getDb();
    const [allProducts, allLevels, allCategories, allUnits, allWarehouses] =
      await Promise.all([
        db.select().from(products),
        db.select().from(stockLevels),
        db.select().from(categories),
        db.select().from(units),
        db.select().from(warehouses),
      ]);

    const catMap = new Map(allCategories.map((c) => [c.id, c.name]));
    const unitMap = new Map(
      allUnits.map((u) => [u.id, { name: u.name, symbol: u.symbol }])
    );

    const whFilter =
      warehouseIdParam !== "all" ? Number(warehouseIdParam) : null;
    const catFilter =
      categoryIdParam !== "all" ? Number(categoryIdParam) : null;

    const stockByProd = new Map<number, number>();
    const stockMapByProdWh = new Map<number, Record<number, number>>();

    for (const lvl of allLevels) {
      const map = stockMapByProdWh.get(lvl.productId) || {};
      map[lvl.warehouseId] = lvl.qty;
      stockMapByProdWh.set(lvl.productId, map);

      if (whFilter && lvl.warehouseId !== whFilter) continue;
      stockByProd.set(
        lvl.productId,
        (stockByProd.get(lvl.productId) || 0) + lvl.qty
      );
    }

    const enriched = allProducts
      .map((p) => {
        const qty = stockByProd.get(p.id) || 0;
        const unit = unitMap.get(p.unitId);
        return {
          id: p.id,
          sku: p.sku,
          name: p.name,
          categoryId: p.categoryId,
          categoryName: catMap.get(p.categoryId) || "-",
          unitId: p.unitId,
          unitName: unit?.name || "-",
          unitSymbol: unit?.symbol || "pcs",
          rackLocation: p.rackLocation,
          minStock: p.minStock,
          buyPrice: p.buyPrice,
          sellPrice: p.sellPrice,
          isActive: p.isActive === 1,
          qty,
          status: getStockStatus(qty, p.minStock),
          stockByWarehouse: stockMapByProdWh.get(p.id) || {},
          createdAt: p.createdAt,
        };
      })
      .filter((item) => {
        if (catFilter && item.categoryId !== catFilter) return false;
        if (search) {
          const hay =
            `${item.sku} ${item.name} ${item.rackLocation} ${item.categoryName}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

    enriched.sort((a, b) => {
      let cmp = 0;
      switch (sortBy) {
        case "name":
          cmp = a.name.localeCompare(b.name, "id");
          break;
        case "categoryName":
          cmp = a.categoryName.localeCompare(b.categoryName, "id");
          break;
        case "qty":
          cmp = a.qty - b.qty;
          break;
        case "buyPrice":
          cmp = a.buyPrice - b.buyPrice;
          break;
        case "sellPrice":
          cmp = a.sellPrice - b.sellPrice;
          break;
        case "sku":
        default:
          cmp = a.sku.localeCompare(b.sku, "id");
          break;
      }
      return sortDir === "desc" ? -cmp : cmp;
    });

    if (format === "xlsx") {
      const buf = await buildExcelExportBuffer(
        "Data Barang",
        [
          { header: "Kode SKU", key: "sku", width: 15 },
          { header: "Nama Barang", key: "name", width: 36 },
          { header: "Kategori", key: "categoryName", width: 22 },
          { header: "Satuan", key: "unitSymbol", width: 12 },
          { header: "Lokasi Rak", key: "rackLocation", width: 13 },
          { header: "Stok", key: "qty", width: 12, numFmt: "#,##0" },
          { header: "Stok Minimum", key: "minStock", width: 14, numFmt: "#,##0" },
          { header: "Status", key: "statusLabel", width: 12 },
          { header: "Harga Beli (Rp)", key: "buyPrice", width: 16, numFmt: "#,##0" },
          { header: "Harga Jual (Rp)", key: "sellPrice", width: 16, numFmt: "#,##0" },
          { header: "Status Aktif", key: "activeLabel", width: 13 },
        ],
        enriched.map((item) => ({
          sku: item.sku,
          name: item.name,
          categoryName: item.categoryName,
          unitSymbol: item.unitSymbol,
          rackLocation: item.rackLocation,
          qty: item.qty,
          minStock: item.minStock,
          statusLabel:
            item.status === "HABIS"
              ? "Habis"
              : item.status === "MENIPIS"
                ? "Menipis"
                : "Aman",
          buyPrice: item.buyPrice,
          sellPrice: item.sellPrice,
          activeLabel: item.isActive ? "Aktif" : "Nonaktif",
        }))
      );

      return new NextResponse(new Uint8Array(buf), {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="data-barang-${new Date().toISOString().slice(0, 10)}.xlsx"`,
        },
      });
    }

    if (format === "csv") {
      const header = [
        "Kode SKU",
        "Nama Barang",
        "Kategori",
        "Satuan",
        "Lokasi Rak",
        "Stok",
        "Stok Minimum",
        "Status",
        "Harga Beli (Rp)",
        "Harga Jual (Rp)",
        "Status Aktif",
      ].join(",");

      const rows = enriched.map((item) =>
        [
          csvEscape(item.sku),
          csvEscape(item.name),
          csvEscape(item.categoryName),
          csvEscape(item.unitSymbol),
          csvEscape(item.rackLocation),
          csvEscape(item.qty),
          csvEscape(item.minStock),
          csvEscape(
            item.status === "HABIS"
              ? "Habis"
              : item.status === "MENIPIS"
                ? "Menipis"
                : "Aman"
          ),
          csvEscape(item.buyPrice),
          csvEscape(item.sellPrice),
          csvEscape(item.isActive ? "Aktif" : "Nonaktif"),
        ].join(",")
      );

      return new NextResponse([header, ...rows].join("\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="data-barang-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    }

    const total = enriched.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const items = allMode
      ? enriched
      : enriched.slice((safePage - 1) * pageSize, safePage * pageSize);

    return NextResponse.json({
      role: user.role,
      items,
      total,
      page: safePage,
      pageSize,
      totalPages,
      categories: allCategories.sort((a, b) => a.name.localeCompare(b.name)),
      units: allUnits.sort((a, b) => a.name.localeCompare(b.name)),
      warehouses: allWarehouses.filter((w) => w.isActive === 1),
    });
  } catch (error) {
    console.error("Barang GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data barang" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Data barang tidak valid",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const db = await getDb();
    const [created] = await db
      .insert(products)
      .values({
        sku: data.sku.toUpperCase(),
        name: data.name,
        categoryId: data.categoryId,
        unitId: data.unitId,
        rackLocation: data.rackLocation.toUpperCase(),
        minStock: data.minStock,
        buyPrice: data.buyPrice,
        sellPrice: data.sellPrice,
        isActive: data.isActive ? 1 : 0,
        createdAt: new Date().toISOString(),
      })
      .returning();

    metric("inventory.products.created", 1, { outcome: "success" });
    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Hanya ADMIN yang dapat mengelola data master barang" },
        { status: 403 }
      );
    }
    const msg = error instanceof Error ? error.message : "Gagal menyimpan";
    const dup = msg.toLowerCase().includes("unique");
    return NextResponse.json(
      { error: dup ? "Kode SKU sudah terdaftar" : msg },
      { status: dup ? 409 : 500 }
    );
  }
}
