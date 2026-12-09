import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { productSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const productId = Number(id);
    if (!Number.isInteger(productId)) {
      return NextResponse.json({ error: "ID barang tidak valid" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data tidak valid" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const db = await getDb();
    const [updated] = await db
      .update(products)
      .set({
        sku: data.sku.toUpperCase(),
        name: data.name,
        categoryId: data.categoryId,
        unitId: data.unitId,
        rackLocation: data.rackLocation.toUpperCase(),
        minStock: data.minStock,
        buyPrice: data.buyPrice,
        sellPrice: data.sellPrice,
        isActive: data.isActive ? 1 : 0,
      })
      .where(eq(products.id, productId))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Barang tidak ditemukan" },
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
        { error: "Hanya ADMIN yang dapat mengubah data barang" },
        { status: 403 }
      );
    }
    const msg = error instanceof Error ? error.message : "Gagal memperbarui";
    const dup = msg.toLowerCase().includes("unique");
    return NextResponse.json(
      { error: dup ? "Kode SKU sudah dipakai barang lain" : msg },
      { status: dup ? 409 : 500 }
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
      return NextResponse.json({ error: "ID barang tidak valid" }, { status: 400 });
    }

    const db = await getDb();
    const deleted = await db
      .delete(products)
      .where(eq(products.id, productId))
      .returning();

    if (!deleted.length) {
      return NextResponse.json(
        { error: "Barang tidak ditemukan" },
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
        { error: "Hanya ADMIN yang dapat menghapus barang" },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: "Gagal menghapus barang" },
      { status: 500 }
    );
  }
}
