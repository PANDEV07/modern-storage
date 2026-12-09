import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import {
  products,
  stockMovements,
  suppliers,
  warehouses,
  warehouseStock,
} from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { csvEscape } from "@/lib/format";

export async function GET(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const reportType = searchParams.get("type") || "inventory";
    const db = await getDb();

    if (reportType === "movements") {
      const [allMovements, allProducts, allWarehouses] = await Promise.all([
        db
          .select()
          .from(stockMovements)
          .orderBy(desc(stockMovements.createdAt)),
        db.select().from(products),
        db.select().from(warehouses),
      ]);

      const prodMap = new Map(allProducts.map((p) => [p.id, p]));
      const whMap = new Map(allWarehouses.map((w) => [w.id, w]));

      const header = [
        "Reference",
        "Date",
        "Type",
        "SKU",
        "Product",
        "From Warehouse",
        "To Warehouse",
        "Quantity",
        "Unit Cost (USD)",
        "Total Value (USD)",
        "Performed By",
        "Notes",
      ].join(",");

      const rows = allMovements.map((m) => {
        const prod = prodMap.get(m.productId);
        const fromWh = m.fromWarehouseId ? whMap.get(m.fromWarehouseId) : null;
        const toWh = m.toWarehouseId ? whMap.get(m.toWarehouseId) : null;
        return [
          csvEscape(m.referenceNo),
          csvEscape(m.createdAt),
          csvEscape(m.type.toUpperCase()),
          csvEscape(prod?.sku || "UNKNOWN"),
          csvEscape(prod?.name || "Deleted"),
          csvEscape(fromWh ? `${fromWh.code} - ${fromWh.name}` : "-"),
          csvEscape(toWh ? `${toWh.code} - ${toWh.name}` : "-"),
          csvEscape(m.quantity),
          csvEscape(m.unitCost.toFixed(2)),
          csvEscape((Math.abs(m.quantity) * m.unitCost).toFixed(2)),
          csvEscape(m.performedBy),
          csvEscape(m.notes),
        ].join(",");
      });

      const csv = [header, ...rows].join("\n");
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="modern-storage-movements-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    }

    // Default: inventory valuation report
    const [allProducts, allStock, allSuppliers] = await Promise.all([
      db.select().from(products),
      db.select().from(warehouseStock),
      db.select().from(suppliers),
    ]);

    const supMap = new Map(allSuppliers.map((s) => [s.id, s]));
    const stockTotals = new Map<number, number>();
    for (const s of allStock) {
      stockTotals.set(
        s.productId,
        (stockTotals.get(s.productId) || 0) + s.quantity
      );
    }

    const header = [
      "SKU",
      "Barcode",
      "Product Name",
      "Category",
      "Supplier",
      "Default Aisle",
      "Unit",
      "Total Stock",
      "Reorder Point",
      "Status",
      "Unit Cost (USD)",
      "Retail Price (USD)",
      "Cost Valuation (USD)",
      "Retail Valuation (USD)",
    ].join(",");

    const rows = allProducts.map((p) => {
      const qty = stockTotals.get(p.id) || 0;
      const status =
        qty === 0
          ? "OUT OF STOCK"
          : qty < p.reorderPoint
            ? "LOW STOCK"
            : "IN STOCK";
      return [
        csvEscape(p.sku),
        csvEscape(p.barcode),
        csvEscape(p.name),
        csvEscape(p.category),
        csvEscape(p.supplierId ? supMap.get(p.supplierId)?.name || "-" : "-"),
        csvEscape(p.aisleLocation),
        csvEscape(p.unit),
        csvEscape(qty),
        csvEscape(p.reorderPoint),
        csvEscape(status),
        csvEscape(p.costPrice.toFixed(2)),
        csvEscape(p.retailPrice.toFixed(2)),
        csvEscape((qty * p.costPrice).toFixed(2)),
        csvEscape((qty * p.retailPrice).toFixed(2)),
      ].join(",");
    });

    const csv = [header, ...rows].join("\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="modern-storage-inventory-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    console.error("CSV export error:", error);
    return NextResponse.json(
      { error: "Failed to generate report" },
      { status: 500 }
    );
  }
}
