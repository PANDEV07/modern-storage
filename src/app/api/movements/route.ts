import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { products, stockMovements, warehouses } from "@/db/schema";
import { getSessionUser, requireSession } from "@/lib/auth";
import { recordStockMovement } from "@/lib/stock-service";

const movementSchema = z.object({
  type: z.enum(["inbound", "outbound", "transfer", "adjustment"]),
  productId: z.coerce.number().int().positive(),
  fromWarehouseId: z.coerce.number().int().positive().nullable().optional(),
  toWarehouseId: z.coerce.number().int().positive().nullable().optional(),
  quantity: z.coerce.number().int().refine((v) => v !== 0, {
    message: "Quantity cannot be zero",
  }),
  notes: z.string().max(300).optional(),
  referenceNo: z.string().max(40).optional(),
});

export async function GET(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const typeFilter = searchParams.get("type") || "all";
    const warehouseFilter = searchParams.get("warehouseId")
      ? Number(searchParams.get("warehouseId"))
      : null;
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    const db = await getDb();
    const [allMovements, allProducts, allWarehouses] = await Promise.all([
      db
        .select()
        .from(stockMovements)
        .orderBy(desc(stockMovements.createdAt))
        .limit(200),
      db.select().from(products),
      db.select().from(warehouses),
    ]);

    const productMap = new Map(allProducts.map((p) => [p.id, p]));
    const warehouseMap = new Map(allWarehouses.map((w) => [w.id, w]));

    const enriched = allMovements
      .map((m) => {
        const prod = productMap.get(m.productId);
        const fromWh = m.fromWarehouseId
          ? warehouseMap.get(m.fromWarehouseId)
          : null;
        const toWh = m.toWarehouseId ? warehouseMap.get(m.toWarehouseId) : null;
        return {
          ...m,
          sku: prod?.sku || "UNKNOWN",
          productName: prod?.name || "Deleted SKU",
          unit: prod?.unit || "pcs",
          fromWarehouseCode: fromWh?.code || null,
          fromWarehouseName: fromWh?.name || null,
          toWarehouseCode: toWh?.code || null,
          toWarehouseName: toWh?.name || null,
          totalValue: Math.abs(m.quantity) * m.unitCost,
        };
      })
      .filter((m) => {
        if (typeFilter !== "all" && m.type !== typeFilter) return false;
        if (
          warehouseFilter &&
          m.fromWarehouseId !== warehouseFilter &&
          m.toWarehouseId !== warehouseFilter
        ) {
          return false;
        }
        if (search) {
          const hay =
            `${m.referenceNo} ${m.sku} ${m.productName} ${m.notes} ${m.performedBy}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

    return NextResponse.json({
      movements: enriched,
      products: allProducts.map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        unit: p.unit,
      })),
      warehouses: allWarehouses.map((w) => ({
        id: w.id,
        code: w.code,
        name: w.name,
        status: w.status,
      })),
    });
  } catch (error) {
    console.error("Movements GET error:", error);
    return NextResponse.json(
      { error: "Failed to load stock movements" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession();
    const body = await request.json();
    const parsed = movementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid stock movement request" },
        { status: 400 }
      );
    }

    const created = await recordStockMovement({
      ...parsed.data,
      performedBy: user.name,
    });

    return NextResponse.json({ movement: created }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const msg =
      error instanceof Error ? error.message : "Failed to record movement";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
