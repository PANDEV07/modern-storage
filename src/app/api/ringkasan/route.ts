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
import { getStockStatus } from "@/lib/format";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const whParam = searchParams.get("warehouseId");
    const warehouseFilter =
      whParam && whParam !== "all" ? Number(whParam) : null;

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
        .orderBy(desc(stockMovements.createdAt))
        .limit(80),
      db.select().from(categories),
      db.select().from(units),
      db.select().from(users),
    ]);

    const catMap = new Map(allCategories.map((c) => [c.id, c.name]));
    const unitMap = new Map(allUnits.map((u) => [u.id, u.symbol]));
    const whMap = new Map(allWarehouses.map((w) => [w.id, w]));
    const prodMap = new Map(allProducts.map((p) => [p.id, p]));
    const userMap = new Map(allUsers.map((u) => [u.id, u.name]));

    const qtyByProduct = new Map<number, number>();
    for (const lvl of allLevels) {
      if (warehouseFilter && lvl.warehouseId !== warehouseFilter) continue;
      qtyByProduct.set(
        lvl.productId,
        (qtyByProduct.get(lvl.productId) || 0) + lvl.qty
      );
    }

    const activeProducts = allProducts.filter((p) => p.isActive === 1);
    let nilaiPersediaan = 0;
    let jumlahMenipis = 0;
    let jumlahHabis = 0;

    const perluDipesan: Array<{
      id: number;
      sku: string;
      name: string;
      categoryName: string;
      unitSymbol: string;
      rackLocation: string;
      qty: number;
      minStock: number;
      status: "MENIPIS" | "HABIS";
    }> = [];

    for (const p of activeProducts) {
      const qty = qtyByProduct.get(p.id) || 0;
      nilaiPersediaan += qty * p.buyPrice;
      const status = getStockStatus(qty, p.minStock);

      if (status === "HABIS") {
        jumlahHabis += 1;
        perluDipesan.push({
          id: p.id,
          sku: p.sku,
          name: p.name,
          categoryName: catMap.get(p.categoryId) || "-",
          unitSymbol: unitMap.get(p.unitId) || "pcs",
          rackLocation: p.rackLocation,
          qty,
          minStock: p.minStock,
          status: "HABIS",
        });
      } else if (status === "MENIPIS") {
        jumlahMenipis += 1;
        perluDipesan.push({
          id: p.id,
          sku: p.sku,
          name: p.name,
          categoryName: catMap.get(p.categoryId) || "-",
          unitSymbol: unitMap.get(p.unitId) || "pcs",
          rackLocation: p.rackLocation,
          qty,
          minStock: p.minStock,
          status: "MENIPIS",
        });
      }
    }

    perluDipesan.sort((a, b) => a.qty - b.qty || a.sku.localeCompare(b.sku));

    const filteredMovements = (
      warehouseFilter
        ? allMovements.filter((m) => m.warehouseId === warehouseFilter)
        : allMovements
    )
      .slice(0, 10)
      .map((m) => {
        const prod = prodMap.get(m.productId);
        const wh = whMap.get(m.warehouseId);
        return {
          id: m.id,
          createdAt: m.createdAt,
          type: m.type,
          referenceNo: m.referenceNo,
          sku: prod?.sku || "-",
          productName: prod?.name || "Barang terhapus",
          unitSymbol: prod ? unitMap.get(prod.unitId) || "pcs" : "pcs",
          warehouseName: wh?.name || "-",
          qty: m.qty,
          reason: m.reason,
          createdByName: userMap.get(m.createdById) || "-",
        };
      });

    return NextResponse.json({
      role: user.role,
      warehouses: allWarehouses.filter((w) => w.isActive === 1),
      kpi: {
        jumlahSku: activeProducts.length,
        nilaiPersediaan,
        jumlahMenipis,
        jumlahHabis,
      },
      perluDipesan,
      pergerakanTerakhir: filteredMovements,
    });
  } catch (error) {
    console.error("Ringkasan GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat ringkasan stok" },
      { status: 500 }
    );
  }
}
