import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { requireAdmin, requireUser } from "@/lib/auth";
import {
  buildImportTemplateBuffer,
  executeProductImport,
  parseImportBuffer,
} from "@/lib/excel-import";

export async function GET() {
  try {
    await requireUser();
    const buf = await buildImportTemplateBuffer();
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="template-import-barang.xlsx"',
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }
    console.error("Template Excel GET error:", error);
    return NextResponse.json(
      { error: "Gagal membuat template Excel" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const formData = await request.formData();
    const file = formData.get("file");
    const mode = String(formData.get("mode") || "preview");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File Excel (.xlsx) atau CSV wajib diunggah." },
        { status: 400 }
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Ukuran file maksimal 5 MB." },
        { status: 400 }
      );
    }

    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const parsedRows = await parseImportBuffer(buffer, file.name);

    const db = await getDb();

    if (mode === "commit") {
      const summary = await executeProductImport(db, parsedRows, admin.id);
      return NextResponse.json({ ok: true, summary }, { status: 201 });
    }

    // Mode pratinjau: cek SKU yang sudah ada di database
    const existingProducts = await db
      .select({ sku: products.sku })
      .from(products);
    const existingSet = new Set(
      existingProducts.map((p) => p.sku.toUpperCase())
    );

    const preview = parsedRows.map((row) => ({
      ...row,
      action: existingSet.has(row.sku) ? ("PERBARUI" as const) : ("BARU" as const),
    }));

    const validCount = preview.filter((r) => r.errors.length === 0).length;
    const errorCount = preview.length - validCount;

    return NextResponse.json({
      filename: file.name,
      totalRows: preview.length,
      validCount,
      errorCount,
      rows: preview,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Hanya ADMIN yang dapat mengimpor data barang" },
        { status: 403 }
      );
    }
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal memproses file Excel",
      },
      { status: 400 }
    );
  }
}
