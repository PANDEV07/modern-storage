import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { warehouses } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";

const updateWarehouseSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  location: z.string().min(2).max(200).optional(),
  manager: z.string().min(2).max(80).optional(),
  capacity: z.coerce.number().int().positive().optional(),
  zones: z.coerce.number().int().positive().optional(),
  status: z.enum(["active", "maintenance"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const warehouseId = Number(id);
    if (!Number.isInteger(warehouseId)) {
      return NextResponse.json(
        { error: "Invalid warehouse ID" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = updateWarehouseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid warehouse update payload" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [updated] = await db
      .update(warehouses)
      .set(parsed.data)
      .where(eq(warehouses.id, warehouseId))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Warehouse not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ warehouse: updated });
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
      { error: "Failed to update warehouse" },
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
    const warehouseId = Number(id);
    if (!Number.isInteger(warehouseId)) {
      return NextResponse.json(
        { error: "Invalid warehouse ID" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const deleted = await db
      .delete(warehouses)
      .where(eq(warehouses.id, warehouseId))
      .returning();

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Warehouse not found" },
        { status: 404 }
      );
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
      { error: "Failed to delete warehouse" },
      { status: 500 }
    );
  }
}
