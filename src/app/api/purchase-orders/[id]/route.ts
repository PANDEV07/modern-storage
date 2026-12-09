import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { purchaseOrders } from "@/db/schema";
import { requireSession } from "@/lib/auth";
import { recordStockMovement } from "@/lib/stock-service";

const updatePoSchema = z.object({
  status: z.enum(["pending", "in_transit", "received", "cancelled"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireSession();
    const { id } = await context.params;
    const poId = Number(id);
    if (!Number.isInteger(poId)) {
      return NextResponse.json({ error: "Invalid PO ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = updatePoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const db = await getDb();
    const [existing] = await db
      .select()
      .from(purchaseOrders)
      .where(eq(purchaseOrders.id, poId))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Purchase order not found" },
        { status: 404 }
      );
    }

    if (existing.status === "received") {
      return NextResponse.json(
        { error: "Received purchase orders cannot be modified" },
        { status: 400 }
      );
    }

    // Automatically record inbound stock movement when PO is received
    if (parsed.data.status === "received") {
      await recordStockMovement({
        type: "inbound",
        productId: existing.productId,
        toWarehouseId: existing.warehouseId,
        quantity: existing.quantity,
        referenceNo: existing.poNumber,
        notes: `Received from Purchase Order ${existing.poNumber}`,
        performedBy: user.name,
      });
    }

    const [updated] = await db
      .update(purchaseOrders)
      .set({ status: parsed.data.status })
      .where(eq(purchaseOrders.id, poId))
      .returning();

    return NextResponse.json({ purchaseOrder: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const msg =
      error instanceof Error ? error.message : "Failed to update PO status";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
