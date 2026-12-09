import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";

const updateProductSchema = z.object({
  sku: z.string().min(2).max(40).optional(),
  barcode: z.string().min(4).max(40).optional(),
  name: z.string().min(2).max(160).optional(),
  category: z.string().min(2).max(60).optional(),
  unit: z.string().min(1).max(20).optional(),
  costPrice: z.coerce.number().min(0).optional(),
  retailPrice: z.coerce.number().min(0).optional(),
  reorderPoint: z.coerce.number().int().min(0).optional(),
  supplierId: z.coerce.number().int().positive().nullable().optional(),
  aisleLocation: z.string().min(1).max(30).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const productId = Number(id);
    if (!Number.isInteger(productId)) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = updateProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid product update payload" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [updated] = await db
      .update(products)
      .set({
        ...parsed.data,
        sku: parsed.data.sku ? parsed.data.sku.trim().toUpperCase() : undefined,
        aisleLocation: parsed.data.aisleLocation
          ? parsed.data.aisleLocation.trim().toUpperCase()
          : undefined,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(products.id, productId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json({ product: updated });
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
    return NextResponse.json(
      { error: "Failed to update product" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const productId = Number(id);
    if (!Number.isInteger(productId)) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const db = await getDb();
    const deleted = await db
      .delete(products)
      .where(eq(products.id, productId))
      .returning();

    if (deleted.length === 0) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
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
    return NextResponse.json(
      { error: "Failed to delete product" },
      { status: 500 }
    );
  }
}
