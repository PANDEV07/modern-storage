import { NextResponse } from "next/server";
import { resetDemoDatabase } from "@/db";
import { requireAdmin } from "@/lib/auth";

export async function POST() {
  try {
    await requireAdmin();
    await resetDemoDatabase();
    return NextResponse.json({ ok: true, message: "Demo data restored." });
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
      { error: "Failed to reset database" },
      { status: 500 }
    );
  }
}
