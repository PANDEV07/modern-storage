import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { metric } from "@vercel/functions";
import { getDb } from "@/db";
import {
  products,
  suppliers,
  warehouses,
  warehouseStock,
} from "@/db/schema";
import { getSessionUser, requireAdmin } from "@/lib/auth";
import { recordStockMovement } from "@/lib/stock-service";

const createProductSchema = z.object({
  sku: z.string().min(2).max(40),
  barcode: z.string().min(4).max(40),
  name: z.string().min(2).max(160),
  category: z.string().min(2).max(60),
  unit: z.string().min(1).max(20).default("pcs"),
  costPrice: z.coerce.number().min(0),
  retailPrice: z.coerce.number().min(0),
  reorderPoint: z.coerce.number().int().min(0).default(50),
  supplierId: z.coerce.number().int().positive().nullable().optional(),
  aisleLocation: z.string().min(1).max(30).default("A-01"),
  initialStock: z.coerce.number().int().min(0).optional(),
  initialWarehouseId: z.coerce.number().int().positive().optional(),
});

export async function GET(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const category = searchParams.get("category") || "all";
    const status = searchParams.get("status") || "all";
    const warehouseIdParam = searchParams.get("warehouseId");
    const warehouseFilter = warehouseIdParam ? Number(warehouseIdParam) : null;

    const db = await getDb();
    const [allProducts, allStock, allWarehouses, allSuppliers] =
      await Promise.all([
        db.select().from(products).orderBy(desc(products.createdAt)),
        db.select().from(warehouseStock),
        db.select().from(warehouses),
        db.select().from(suppliers),
      ]);

    const warehouseMap = new Map(allWarehouses.map((w) => [w.id, w]));
    const supplierMap = new Map(allSuppliers.map((s) => [s.id, s]));

    const stockMap = new Map<
      number,
      Array<{
        warehouseId: number;
        warehouseCode: string;
        warehouseName: string;
        quantity: number;
        rackCode: string;
      }>
    >();

    for (const s of allStock) {
      const wh = warehouseMap.get(s.warehouseId);
      if (!wh) continue;
      const list = stockMap.get(s.productId) || [];
      list.push({
        warehouseId: wh.id,
        warehouseCode: wh.code,
        warehouseName: wh.name,
        quantity: s.quantity,
        rackCode: s.rackCode,
      });
      stockMap.set(s.productId, list);
    }

    const enriched = allProducts
      .map((p) => {
        const stocks = stockMap.get(p.id) || [];
        const totalStock = warehouseFilter
          ? stocks.find((s) => s.warehouseId === warehouseFilter)?.quantity || 0
          : stocks.reduce((sum, s) => sum + s.quantity, 0);

        const stockStatus: "in_stock" | "low_stock" | "out_of_stock" =
          totalStock === 0
            ? "out_of_stock"
            : totalStock < p.reorderPoint
              ? "low_stock"
              : "in_stock";

        return {
          ...p,
          supplierName: p.supplierId
            ? supplierMap.get(p.supplierId)?.name || "Unassigned"
            : "Unassigned",
          totalStock,
          stockStatus,
          inventoryValue: totalStock * p.costPrice,
          stocks,
        };
      })
      .filter((item) => {
        if (category !== "all" && item.category !== category) return false;
        if (status !== "all" && item.stockStatus !== status) return false;
        if (warehouseFilter && item.totalStock === 0) {
          // still show if it's mapped to this warehouse
          const hasEntry = item.stocks.some(
            (s) => s.warehouseId === warehouseFilter
          );
          if (!hasEntry) return false;
        }
        if (search) {
          const hay =
            `${item.sku} ${item.barcode} ${item.name} ${item.category} ${item.supplierName} ${item.aisleLocation}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

    return NextResponse.json({
      products: enriched,
      categories: Array.from(new Set(allProducts.map((p) => p.category))).sort(),
      warehouses: allWarehouses,
      suppliers: allSuppliers,
    });
  } catch (error) {
    console.error("Products GET error:", error);
    return NextResponse.json(
      { error: "Failed to load inventory products" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = createProductSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid product data",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const db = await getDb();
    const now = new Date().toISOString();

    const [created] = await db
      .insert(products)
      .values({
        sku: data.sku.trim().toUpperCase(),
        barcode: data.barcode.trim(),
        name: data.name.trim(),
        category: data.category.trim(),
        unit: data.unit.trim(),
        costPrice: data.costPrice,
        retailPrice: data.retailPrice,
        reorderPoint: data.reorderPoint,
        supplierId: data.supplierId || null,
        aisleLocation: data.aisleLocation.trim().toUpperCase(),
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (
      data.initialStock &&
      data.initialStock > 0 &&
      data.initialWarehouseId
    ) {
      await recordStockMovement({
        type: "inbound",
        productId: created.id,
        toWarehouseId: data.initialWarehouseId,
        quantity: data.initialStock,
        notes: "Initial opening stock on SKU creation",
        performedBy: admin.name,
      });
    }

    metric("inventory.products.created", 1, { outcome: "success" });
    return NextResponse.json({ product: created }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Admin role required to create products" },
        { status: 403 }
      );
    }
    const msg = error instanceof Error ? error.message : "Failed to create SKU";
    const isDuplicate = msg.toLowerCase().includes("unique");
    return NextResponse.json(
      { error: isDuplicate ? "SKU or Barcode already exists" : msg },
      { status: isDuplicate ? 409 : 500 }
    );
  }
}
