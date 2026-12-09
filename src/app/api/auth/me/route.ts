import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, getDbInfo } from "@/db";

export async function GET() {
  try {
    await getDb(); // ensures DB & seed initialized
    const user = await getSessionUser();
    return NextResponse.json({
      user,
      database: getDbInfo(),
    });
  } catch (error) {
    console.error("Auth me error:", error);
    return NextResponse.json(
      { error: "Failed to check session" },
      { status: 500 }
    );
  }
}
