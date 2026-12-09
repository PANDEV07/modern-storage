import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { stockMovements, suppliers } from "@/db/schema";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { supplierSchema } from "@/lib/validators";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }

    const db = await getDb();
    const [allSuppliers, allMovements] = await Promise.all([
      db.select().from(suppliers).orderBy(desc(suppliers.createdAt)),
      db.select().from(stockMovements),
    ]);

    const txCount = new Map<number, number>();
    for (const m of allMovements) {
      if (m.supplierId) {
        txCount.set(m.supplierId, (txCount.get(m.supplierId) || 0) + 1);
      }
    }

    return NextResponse.json({
      role: user.role,
      items: allSuppliers.map((s) => ({
        ...s,
        transactionCount: txCount.get(s.id) || 0,
      })),
    });
  } catch (error) {
    console.error("Pemasok GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar pemasok" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = supplierSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pemasok tidak valid" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [created] = await db
      .insert(suppliers)
      .values({
        name: parsed.data.name,
        contactName: parsed.data.contactName,
        phone: parsed.data.phone,
        address: parsed.data.address || "",
        createdAt: new Date().toISOString(),
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Hanya ADMIN yang dapat menambah pemasok" },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: "Gagal menyimpan pemasok" },
      { status: 500 }
    );
  }
}
