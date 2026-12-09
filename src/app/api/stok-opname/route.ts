import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import {
  products,
  stockLevels,
  stockOpnameItems,
  stockOpnames,
  units,
  users,
  warehouses,
} from "@/db/schema";
import { getCurrentUser, requireStaffOrAdmin } from "@/lib/auth";
import { applyStockOpname } from "@/lib/stock-service";
import { stockOpnameSchema } from "@/lib/validators";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const db = await getDb();

    const [
      allWarehouses,
      allProducts,
      allLevels,
      allUnits,
      allOpnames,
      allOpnameItems,
      allUsers,
    ] = await Promise.all([
      db.select().from(warehouses),
      db.select().from(products),
      db.select().from(stockLevels),
      db.select().from(units),
      db
        .select()
        .from(stockOpnames)
        .orderBy(desc(stockOpnames.createdAt))
        .limit(20),
      db.select().from(stockOpnameItems),
      db.select().from(users),
    ]);

    const activeWarehouses = allWarehouses.filter((w) => w.isActive === 1);
    const selectedWarehouseId =
      Number(searchParams.get("warehouseId")) || activeWarehouses[0]?.id || 1;

    const unitMap = new Map(allUnits.map((u) => [u.id, u.symbol]));
    const whMap = new Map(allWarehouses.map((w) => [w.id, w.name]));
    const userMap = new Map(allUsers.map((u) => [u.id, u.name]));

    const levelByProduct = new Map<number, number>();
    for (const lvl of allLevels) {
      if (lvl.warehouseId === selectedWarehouseId) {
        levelByProduct.set(lvl.productId, lvl.qty);
      }
    }

    const items = allProducts
      .filter((p) => p.isActive === 1)
      .sort((a, b) => a.sku.localeCompare(b.sku))
      .map((p) => ({
        productId: p.id,
        sku: p.sku,
        name: p.name,
        rackLocation: p.rackLocation,
        unitSymbol: unitMap.get(p.unitId) || "pcs",
        systemQty: levelByProduct.get(p.id) || 0,
      }));

    const itemsByOpname = new Map<
      number,
      { total: number; adjusted: number }
    >();
    for (const oi of allOpnameItems) {
      const cur = itemsByOpname.get(oi.opnameId) || { total: 0, adjusted: 0 };
      cur.total += 1;
      if (oi.diffQty !== 0) cur.adjusted += 1;
      itemsByOpname.set(oi.opnameId, cur);
    }

    const history = allOpnames.map((op) => {
      const stat = itemsByOpname.get(op.id) || { total: 0, adjusted: 0 };
      return {
        id: op.id,
        opnameNo: op.opnameNo,
        warehouseName: whMap.get(op.warehouseId) || "-",
        notes: op.notes,
        countedItems: stat.total,
        adjustedItems: stat.adjusted,
        createdByName: userMap.get(op.createdById) || "-",
        createdAt: op.createdAt,
      };
    });

    return NextResponse.json({
      role: user.role,
      selectedWarehouseId,
      warehouses: activeWarehouses,
      items,
      history,
    });
  } catch (error) {
    console.error("Stok Opname GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data stok opname" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireStaffOrAdmin();
    const body = await request.json();
    const parsed = stockOpnameSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data opname tidak valid" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const result = await applyStockOpname(db, {
      ...parsed.data,
      createdById: user.id,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Peran VIEWER tidak dapat menerapkan penyesuaian stok opname" },
        { status: 403 }
      );
    }
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal menyimpan stok opname",
      },
      { status: 400 }
    );
  }
}
