import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";

const updateUserSchema = z.object({
  role: z.enum(["admin", "staff"]).optional(),
  isActive: z.boolean().optional(),
  warehouseId: z.coerce.number().int().positive().nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const targetId = Number(id);
    if (!Number.isInteger(targetId)) {
      return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update data" }, { status: 400 });
    }

    if (targetId === admin.id && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "You cannot deactivate your own admin account" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const updateValues: Partial<typeof users.$inferInsert> = {};
    if (parsed.data.role !== undefined) updateValues.role = parsed.data.role;
    if (parsed.data.isActive !== undefined)
      updateValues.isActive = parsed.data.isActive ? 1 : 0;
    if (parsed.data.warehouseId !== undefined)
      updateValues.warehouseId = parsed.data.warehouseId;

    const [updated] = await db
      .update(users)
      .set(updateValues)
      .where(eq(users.id, targetId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        role: updated.role,
        warehouseId: updated.warehouseId,
        isActive: Boolean(updated.isActive),
      },
    });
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
      { error: "Failed to update user" },
      { status: 500 }
    );
  }
}
