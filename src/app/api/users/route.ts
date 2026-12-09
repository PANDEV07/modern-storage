import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { getDb, getDbInfo } from "@/db";
import { users, warehouses } from "@/db/schema";
import { hashPassword, requireAdmin } from "@/lib/auth";

const createUserSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(64),
  role: z.enum(["admin", "staff"]).default("staff"),
  warehouseId: z.coerce.number().int().positive().nullable().optional(),
});

export async function GET() {
  try {
    await requireAdmin();
    const db = await getDb();
    const [allUsers, allWarehouses] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)),
      db.select().from(warehouses),
    ]);

    const whMap = new Map(allWarehouses.map((w) => [w.id, w]));

    return NextResponse.json({
      users: allUsers.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        warehouseId: u.warehouseId,
        warehouseName: u.warehouseId
          ? whMap.get(u.warehouseId)?.name || "Unassigned"
          : "All Warehouses",
        isActive: Boolean(u.isActive),
        createdAt: u.createdAt,
      })),
      warehouses: allWarehouses.map((w) => ({
        id: w.id,
        code: w.code,
        name: w.name,
      })),
      database: getDbInfo(),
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
      { error: "Failed to load users" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide valid name, email, and password (min 6 chars)" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [created] = await db
      .insert(users)
      .values({
        name: parsed.data.name.trim(),
        email: parsed.data.email.trim().toLowerCase(),
        passwordHash: hashPassword(parsed.data.password),
        role: parsed.data.role,
        warehouseId: parsed.data.warehouseId || null,
        isActive: 1,
        createdAt: new Date().toISOString(),
      })
      .returning();

    return NextResponse.json(
      {
        user: {
          id: created.id,
          name: created.name,
          email: created.email,
          role: created.role,
          warehouseId: created.warehouseId,
          isActive: Boolean(created.isActive),
          createdAt: created.createdAt,
        },
      },
      { status: 201 }
    );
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
    const msg = error instanceof Error ? error.message : "Failed to add user";
    return NextResponse.json(
      {
        error: msg.toLowerCase().includes("unique")
          ? "Email is already registered"
          : msg,
      },
      { status: 400 }
    );
  }
}
