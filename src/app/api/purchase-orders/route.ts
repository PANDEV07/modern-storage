import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { metric } from "@vercel/functions";
import { getDb } from "@/db";
import { products, purchaseOrders } from "@/db/schema";
import { requireSession } from "@/lib/auth";
import { generateReference } from "@/lib/format";

const createPoSchema = z.object({
  supplierId: z.coerce.number().int().positive(),
  warehouseId: z.coerce.number().int().positive(),
  productId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().positive(),
  expectedDate: z.string().min(8),
});

export async function POST(request: Request) {
  try {
    const user = await requireSession();
    const body = await request.json();
    const parsed = createPoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid purchase order details" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [prod] = await db
      .select()
      .from(products)
      .where(eq(products.id, parsed.data.productId))
      .limit(1);

    if (!prod) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const [created] = await db
      .insert(purchaseOrders)
      .values({
        poNumber: generateReference("PO"),
        supplierId: parsed.data.supplierId,
        warehouseId: parsed.data.warehouseId,
        productId: parsed.data.productId,
        quantity: parsed.data.quantity,
        totalCost: parsed.data.quantity * prod.costPrice,
        status: "pending",
        expectedDate: parsed.data.expectedDate,
        createdBy: user.name,
        createdAt: new Date().toISOString(),
      })
      .returning();

    metric("purchase_orders.created", 1, { outcome: "success" });
    return NextResponse.json({ purchaseOrder: created }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to create purchase order" },
      { status: 500 }
    );
  }
}
