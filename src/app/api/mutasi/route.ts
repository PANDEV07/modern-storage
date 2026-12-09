import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  products,
  stockLevels,
  stockMovements,
  suppliers,
  units,
  users,
  warehouses,
} from "@/db/schema";
import { getCurrentUser, requireStaffOrAdmin } from "@/lib/auth";
import { recordStockIn, recordStockOut } from "@/lib/stock-service";
import { stockInSchema, stockOutSchema } from "@/lib/validators";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const typeFilter = searchParams.get("type"); // IN | OUT | ADJUSTMENT

    const db = await getDb();
    const [
      allWarehouses,
      allSuppliers,
      allProducts,
      allLevels,
      allUnits,
      allUsers,
      movRows,
    ] = await Promise.all([
      db.select().from(warehouses),
      db.select().from(suppliers),
      db.select().from(products),
      db.select().from(stockLevels),
      db.select().from(units),
      db.select().from(users),
      typeFilter === "IN" || typeFilter === "OUT" || typeFilter === "ADJUSTMENT"
        ? db
            .select()
            .from(stockMovements)
            .where(eq(stockMovements.type, typeFilter))
            .orderBy(desc(stockMovements.createdAt))
            .limit(40)
        : db
            .select()
            .from(stockMovements)
            .orderBy(desc(stockMovements.createdAt))
            .limit(40),
    ]);

    const unitMap = new Map(allUnits.map((u) => [u.id, u.symbol]));
    const prodMap = new Map(allProducts.map((p) => [p.id, p]));
    const whMap = new Map(allWarehouses.map((w) => [w.id, w.name]));
    const supMap = new Map(allSuppliers.map((s) => [s.id, s.name]));
    const userMap = new Map(allUsers.map((u) => [u.id, u.name]));

    const stockByProdWh = new Map<number, Record<number, number>>();
    for (const lvl of allLevels) {
      const m = stockByProdWh.get(lvl.productId) || {};
      m[lvl.warehouseId] = lvl.qty;
      stockByProdWh.set(lvl.productId, m);
    }

    return NextResponse.json({
      role: user.role,
      warehouses: allWarehouses.filter((w) => w.isActive === 1),
      suppliers: allSuppliers.sort((a, b) => a.name.localeCompare(b.name)),
      products: allProducts
        .filter((p) => p.isActive === 1)
        .sort((a, b) => a.sku.localeCompare(b.sku))
        .map((p) => ({
          id: p.id,
          sku: p.sku,
          name: p.name,
          rackLocation: p.rackLocation,
          buyPrice: p.buyPrice,
          sellPrice: p.sellPrice,
          unitSymbol: unitMap.get(p.unitId) || "pcs",
          stockByWarehouse: stockByProdWh.get(p.id) || {},
        })),
      history: movRows.map((m) => {
        const prod = prodMap.get(m.productId);
        return {
          id: m.id,
          createdAt: m.createdAt,
          type: m.type,
          referenceNo: m.referenceNo,
          sku: prod?.sku || "-",
          productName: prod?.name || "-",
          unitSymbol: prod ? unitMap.get(prod.unitId) || "pcs" : "pcs",
          warehouseName: whMap.get(m.warehouseId) || "-",
          supplierName: m.supplierId ? supMap.get(m.supplierId) || "-" : "-",
          reason: m.reason,
          notes: m.notes,
          qty: m.qty,
          createdByName: userMap.get(m.createdById) || "-",
        };
      }),
    });
  } catch (error) {
    console.error("Mutasi GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data transaksi" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireStaffOrAdmin();
    const body = await request.json();
    const db = await getDb();

    if (body?.mode === "IN") {
      const parsed = stockInSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Input barang masuk tidak valid" },
          { status: 400 }
        );
      }
      const created = await recordStockIn(db, {
        ...parsed.data,
        createdById: user.id,
      });
      return NextResponse.json({ movements: created }, { status: 201 });
    }

    if (body?.mode === "OUT") {
      const parsed = stockOutSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Input barang keluar tidak valid" },
          { status: 400 }
        );
      }
      const created = await recordStockOut(db, {
        ...parsed.data,
        createdById: user.id,
      });
      return NextResponse.json({ movements: created }, { status: 201 });
    }

    return NextResponse.json(
      { error: "Jenis transaksi harus IN atau OUT" },
      { status: 400 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Peran VIEWER tidak memiliki izin mencatat transaksi stok" },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Transaksi gagal" },
      { status: 400 }
    );
  }
}
