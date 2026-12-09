import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { products, purchaseOrders, suppliers, warehouses } from "@/db/schema";
import { getSessionUser, requireAdmin } from "@/lib/auth";

const createSupplierSchema = z.object({
  code: z.string().min(2).max(20),
  name: z.string().min(2).max(120),
  contactPerson: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().min(5).max(40),
  leadTimeDays: z.coerce.number().int().min(1).max(90).default(5),
});

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    const [allSuppliers, allProducts, allPOs, allWarehouses] =
      await Promise.all([
        db.select().from(suppliers).orderBy(desc(suppliers.createdAt)),
        db.select().from(products),
        db
          .select()
          .from(purchaseOrders)
          .orderBy(desc(purchaseOrders.createdAt)),
        db.select().from(warehouses),
      ]);

    const supplierMap = new Map(allSuppliers.map((s) => [s.id, s]));
    const productMap = new Map(allProducts.map((p) => [p.id, p]));
    const warehouseMap = new Map(allWarehouses.map((w) => [w.id, w]));

    const enrichedSuppliers = allSuppliers.map((s) => ({
      ...s,
      skuCount: allProducts.filter((p) => p.supplierId === s.id).length,
      openPoCount: allPOs.filter(
        (po) =>
          po.supplierId === s.id &&
          (po.status === "pending" || po.status === "in_transit")
      ).length,
    }));

    const enrichedPOs = allPOs.map((po) => {
      const sup = supplierMap.get(po.supplierId);
      const prod = productMap.get(po.productId);
      const wh = warehouseMap.get(po.warehouseId);
      return {
        ...po,
        supplierName: sup?.name || "Unknown Supplier",
        sku: prod?.sku || "UNKNOWN",
        productName: prod?.name || "Deleted Product",
        warehouseCode: wh?.code || "WH",
        warehouseName: wh?.name || "Unknown Warehouse",
      };
    });

    return NextResponse.json({
      suppliers: enrichedSuppliers,
      purchaseOrders: enrichedPOs,
      products: allProducts.map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        costPrice: p.costPrice,
        supplierId: p.supplierId,
      })),
      warehouses: allWarehouses.map((w) => ({
        id: w.id,
        code: w.code,
        name: w.name,
      })),
    });
  } catch (error) {
    console.error("Suppliers GET error:", error);
    return NextResponse.json(
      { error: "Failed to load suppliers and purchase orders" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = createSupplierSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid supplier details" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [created] = await db
      .insert(suppliers)
      .values({
        code: parsed.data.code.trim().toUpperCase(),
        name: parsed.data.name.trim(),
        contactPerson: parsed.data.contactPerson.trim(),
        email: parsed.data.email.trim().toLowerCase(),
        phone: parsed.data.phone.trim(),
        leadTimeDays: parsed.data.leadTimeDays,
        status: "active",
        createdAt: new Date().toISOString(),
      })
      .returning();

    return NextResponse.json({ supplier: created }, { status: 201 });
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
      error instanceof Error ? error.message : "Failed to create supplier";
    return NextResponse.json(
      { error: msg.toLowerCase().includes("unique") ? "Supplier code already exists" : msg },
      { status: 400 }
    );
  }
}
