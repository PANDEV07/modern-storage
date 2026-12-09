import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { getDb, getDbInfo } from "@/db";
import { categories, units, users, warehouses } from "@/db/schema";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import {
  categorySchema,
  unitSchema,
  userCreateSchema,
  warehouseSchema,
} from "@/lib/validators";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }

    const db = await getDb();
    const [allWarehouses, allCategories, allUnits, allUsers] =
      await Promise.all([
        db.select().from(warehouses),
        db.select().from(categories),
        db.select().from(units),
        db.select().from(users),
      ]);

    return NextResponse.json({
      role: user.role,
      currentUserId: user.id,
      database: getDbInfo(),
      warehouses: allWarehouses.map((w) => ({
        ...w,
        isActive: w.isActive === 1,
      })),
      categories: allCategories.sort((a, b) => a.name.localeCompare(b.name)),
      units: allUnits.sort((a, b) => a.name.localeCompare(b.name)),
      users: allUsers.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        isActive: u.isActive === 1,
        createdAt: u.createdAt,
      })),
    });
  } catch (error) {
    console.error("Pengaturan GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat pengaturan" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const entity = body?.entity;
    const db = await getDb();
    const now = new Date().toISOString();

    if (entity === "warehouse") {
      const parsed = warehouseSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Data gudang tidak valid" },
          { status: 400 }
        );
      }
      const [created] = await db
        .insert(warehouses)
        .values({
          code: parsed.data.code.toUpperCase(),
          name: parsed.data.name,
          address: parsed.data.address || "",
          isActive: parsed.data.isActive ? 1 : 0,
          createdAt: now,
        })
        .returning();
      return NextResponse.json({ item: created }, { status: 201 });
    }

    if (entity === "category") {
      const parsed = categorySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Nama kategori tidak valid" },
          { status: 400 }
        );
      }
      const [created] = await db
        .insert(categories)
        .values({ name: parsed.data.name, createdAt: now })
        .returning();
      return NextResponse.json({ item: created }, { status: 201 });
    }

    if (entity === "unit") {
      const parsed = unitSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Data satuan tidak valid" },
          { status: 400 }
        );
      }
      const [created] = await db
        .insert(units)
        .values({
          name: parsed.data.name,
          symbol: parsed.data.symbol,
          createdAt: now,
        })
        .returning();
      return NextResponse.json({ item: created }, { status: 201 });
    }

    if (entity === "user") {
      const parsed = userCreateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Data pengguna tidak valid" },
          { status: 400 }
        );
      }
      const [created] = await db
        .insert(users)
        .values({
          name: parsed.data.name,
          email: parsed.data.email.toLowerCase(),
          passwordHash: await bcrypt.hash(parsed.data.password, 10),
          role: parsed.data.role,
          isActive: 1,
          createdAt: now,
        })
        .returning();
      return NextResponse.json(
        {
          item: {
            id: created.id,
            name: created.name,
            email: created.email,
            role: created.role,
            isActive: true,
          },
        },
        { status: 201 }
      );
    }

    return NextResponse.json(
      { error: "Entitas pengaturan tidak dikenali" },
      { status: 400 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Hanya ADMIN yang dapat mengubah pengaturan" },
        { status: 403 }
      );
    }
    const msg = error instanceof Error ? error.message : "Gagal menyimpan";
    const dup = msg.toLowerCase().includes("unique");
    return NextResponse.json(
      { error: dup ? "Data dengan kode/nama/email tersebut sudah ada" : msg },
      { status: dup ? 409 : 400 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const entity = body?.entity;
    const id = Number(body?.id);
    if (!Number.isInteger(id)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });
    }

    const db = await getDb();

    if (entity === "warehouse") {
      const [updated] = await db
        .update(warehouses)
        .set({
          name: body.name ? String(body.name).trim() : undefined,
          address:
            body.address !== undefined ? String(body.address).trim() : undefined,
          isActive:
            body.isActive !== undefined ? (body.isActive ? 1 : 0) : undefined,
        })
        .where(eq(warehouses.id, id))
        .returning();
      return NextResponse.json({ item: updated });
    }

    if (entity === "user") {
      if (id === admin.id && body.isActive === false) {
        return NextResponse.json(
          { error: "Anda tidak dapat menonaktifkan akun sendiri" },
          { status: 400 }
        );
      }
      const [updated] = await db
        .update(users)
        .set({
          role: body.role || undefined,
          isActive:
            body.isActive !== undefined ? (body.isActive ? 1 : 0) : undefined,
        })
        .where(eq(users.id, id))
        .returning();
      return NextResponse.json({ item: updated });
    }

    return NextResponse.json({ error: "Entitas tidak didukung" }, { status: 400 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Hanya ADMIN yang dapat mengubah pengaturan" },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: "Gagal memperbarui pengaturan" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const entity = searchParams.get("entity");
    const id = Number(searchParams.get("id"));
    if (!Number.isInteger(id)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });
    }

    const db = await getDb();
    if (entity === "category") {
      await db.delete(categories).where(eq(categories.id, id));
      return NextResponse.json({ ok: true });
    }
    if (entity === "unit") {
      await db.delete(units).where(eq(units.id, id));
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Entitas tidak didukung" }, { status: 400 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Hanya ADMIN yang dapat menghapus data master" },
        { status: 403 }
      );
    }
    return NextResponse.json(
      {
        error:
          "Tidak dapat menghapus karena masih digunakan oleh data barang aktif.",
      },
      { status: 409 }
    );
  }
}
