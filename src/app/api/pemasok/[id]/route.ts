import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { suppliers } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { supplierSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const supplierId = Number(id);
    if (!Number.isInteger(supplierId)) {
      return NextResponse.json({ error: "ID pemasok tidak valid" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = supplierSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pemasok tidak valid" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [updated] = await db
      .update(suppliers)
      .set({
        name: parsed.data.name,
        contactName: parsed.data.contactName,
        phone: parsed.data.phone,
        address: parsed.data.address || "",
      })
      .where(eq(suppliers.id, supplierId))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Pemasok tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ item: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Hanya ADMIN yang dapat mengubah pemasok" },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: "Gagal memperbarui pemasok" },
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
    const supplierId = Number(id);
    if (!Number.isInteger(supplierId)) {
      return NextResponse.json({ error: "ID pemasok tidak valid" }, { status: 400 });
    }

    const db = await getDb();
    const deleted = await db
      .delete(suppliers)
      .where(eq(suppliers.id, supplierId))
      .returning();

    if (!deleted.length) {
      return NextResponse.json(
        { error: "Pemasok tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Hanya ADMIN yang dapat menghapus pemasok" },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: "Gagal menghapus pemasok" },
      { status: 500 }
    );
  }
}
