import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { products, warehouses, warehouseStock } from "@/db/schema";
import { getSessionUser, requireAdmin } from "@/lib/auth";

const createWarehouseSchema = z.object({
  code: z.string().min(2).max(20),
  name: z.string().min(2).max(120),
  location: z.string().min(2).max(200),
  manager: z.string().min(2).max(80),
  capacity: z.coerce.number().int().positive(),
  zones: z.coerce.number().int().positive().default(6),
  status: z.enum(["active", "maintenance"]).default("active"),
});

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    const [allWarehouses, allStock, allProducts] = await Promise.all([
      db.select().from(warehouses),
      db.select().from(warehouseStock),
      db.select().from(products),
    ]);

    const productMap = new Map(allProducts.map((p) => [p.id, p]));

    const enriched = allWarehouses.map((w) => {
      const stocks = allStock.filter((s) => s.warehouseId === w.id);
      const occupiedUnits = stocks.reduce((sum, s) => sum + s.quantity, 0);
      const totalValue = stocks.reduce((sum, s) => {
        const prod = productMap.get(s.productId);
        return sum + s.quantity * (prod?.costPrice || 0);
      }, 0);
      const activeSkus = stocks.filter((s) => s.quantity > 0).length;
      const utilizationPct =
        w.capacity > 0
          ? Math.min(100, Math.round((occupiedUnits / w.capacity) * 100))
          : 0;

      const items = stocks
        .map((s) => {
          const prod = productMap.get(s.productId);
          if (!prod) return null;
          return {
            productId: prod.id,
            sku: prod.sku,
            name: prod.name,
            category: prod.category,
            unit: prod.unit,
            quantity: s.quantity,
            rackCode: s.rackCode,
            value: s.quantity * prod.costPrice,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .sort((a, b) => b.quantity - a.quantity);

      return {
        ...w,
        occupiedUnits,
        activeSkus,
        totalValue,
        utilizationPct,
        items,
      };
    });

    return NextResponse.json({ warehouses: enriched });
  } catch (error) {
    console.error("Warehouses GET error:", error);
    return NextResponse.json(
      { error: "Failed to load warehouses" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = createWarehouseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid warehouse details" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [created] = await db
      .insert(warehouses)
      .values({
        code: parsed.data.code.trim().toUpperCase(),
        name: parsed.data.name.trim(),
        location: parsed.data.location.trim(),
        manager: parsed.data.manager.trim(),
        capacity: parsed.data.capacity,
        zones: parsed.data.zones,
        status: parsed.data.status,
        createdAt: new Date().toISOString(),
      })
      .returning();

    return NextResponse.json({ warehouse: created }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Admin role required" },
        { status: 403 }
      );
    }
    const msg =
      error instanceof Error ? error.message : "Failed to create warehouse";
    const isDup = msg.toLowerCase().includes("unique");
    return NextResponse.json(
      { error: isDup ? "Warehouse code already exists" : msg },
      { status: isDup ? 409 : 500 }
    );
  }
}
