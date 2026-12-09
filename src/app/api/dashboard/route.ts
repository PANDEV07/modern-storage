import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getDb, getDbInfo } from "@/db";
import {
  products,
  purchaseOrders,
  stockMovements,
  suppliers,
  warehouses,
  warehouseStock,
} from "@/db/schema";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    const [
      allWarehouses,
      allProducts,
      allStock,
      allMovements,
      allPOs,
      allSuppliers,
    ] = await Promise.all([
      db.select().from(warehouses),
      db.select().from(products),
      db.select().from(warehouseStock),
      db
        .select()
        .from(stockMovements)
        .orderBy(desc(stockMovements.createdAt))
        .limit(100),
      db.select().from(purchaseOrders),
      db.select().from(suppliers),
    ]);

    const productMap = new Map(allProducts.map((p) => [p.id, p]));
    const warehouseMap = new Map(allWarehouses.map((w) => [w.id, w]));
    const supplierMap = new Map(allSuppliers.map((s) => [s.id, s]));

    // Compute per-product and per-warehouse totals
    const stockByProduct = new Map<number, number>();
    const stockByWarehouse = new Map<number, number>();
    const skuCountByWarehouse = new Map<number, number>();

    for (const s of allStock) {
      stockByProduct.set(
        s.productId,
        (stockByProduct.get(s.productId) || 0) + s.quantity
      );
      stockByWarehouse.set(
        s.warehouseId,
        (stockByWarehouse.get(s.warehouseId) || 0) + s.quantity
      );
      if (s.quantity > 0) {
        skuCountByWarehouse.set(
          s.warehouseId,
          (skuCountByWarehouse.get(s.warehouseId) || 0) + 1
        );
      }
    }

    let totalUnits = 0;
    let totalCostValuation = 0;
    let totalRetailValuation = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    const categoryStats = new Map<
      string,
      { category: string; units: number; valuation: number; skus: number }
    >();

    const lowStockAlerts: Array<{
      id: number;
      sku: string;
      name: string;
      category: string;
      currentStock: number;
      reorderPoint: number;
      supplierName: string;
      status: "out_of_stock" | "low_stock";
    }> = [];

    for (const p of allProducts) {
      const qty = stockByProduct.get(p.id) || 0;
      totalUnits += qty;
      totalCostValuation += qty * p.costPrice;
      totalRetailValuation += qty * p.retailPrice;

      const cat = categoryStats.get(p.category) || {
        category: p.category,
        units: 0,
        valuation: 0,
        skus: 0,
      };
      cat.units += qty;
      cat.valuation += qty * p.costPrice;
      cat.skus += 1;
      categoryStats.set(p.category, cat);

      if (qty === 0) {
        outOfStockCount += 1;
        lowStockAlerts.push({
          id: p.id,
          sku: p.sku,
          name: p.name,
          category: p.category,
          currentStock: qty,
          reorderPoint: p.reorderPoint,
          supplierName: p.supplierId
            ? supplierMap.get(p.supplierId)?.name || "Unassigned"
            : "Unassigned",
          status: "out_of_stock",
        });
      } else if (qty < p.reorderPoint) {
        lowStockCount += 1;
        lowStockAlerts.push({
          id: p.id,
          sku: p.sku,
          name: p.name,
          category: p.category,
          currentStock: qty,
          reorderPoint: p.reorderPoint,
          supplierName: p.supplierId
            ? supplierMap.get(p.supplierId)?.name || "Unassigned"
            : "Unassigned",
          status: "low_stock",
        });
      }
    }

    lowStockAlerts.sort((a, b) => a.currentStock - b.currentStock);

    // Warehouse capacity summary
    const warehouseUtilization = allWarehouses.map((w) => {
      const occupied = stockByWarehouse.get(w.id) || 0;
      const pct =
        w.capacity > 0 ? Math.min(100, Math.round((occupied / w.capacity) * 100)) : 0;
      return {
        id: w.id,
        code: w.code,
        name: w.name,
        location: w.location,
        status: w.status,
        capacity: w.capacity,
        occupied,
        utilizationPct: pct,
        activeSkus: skuCountByWarehouse.get(w.id) || 0,
      };
    });

    // 10-day movement chart series
    const dayBuckets: Array<{
      date: string;
      label: string;
      inbound: number;
      outbound: number;
    }> = [];
    const bucketMap = new Map<
      string,
      { date: string; label: string; inbound: number; outbound: number }
    >();

    for (let i = 9; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
      }).format(d);
      const bucket = { date: key, label, inbound: 0, outbound: 0 };
      dayBuckets.push(bucket);
      bucketMap.set(key, bucket);
    }

    for (const m of allMovements) {
      const key = m.createdAt.slice(0, 10);
      const bucket = bucketMap.get(key);
      if (!bucket) continue;
      if (m.type === "inbound") bucket.inbound += m.quantity;
      if (m.type === "outbound") bucket.outbound += m.quantity;
    }

    // Recent movements enriched
    const recentMovements = allMovements.slice(0, 8).map((m) => {
      const prod = productMap.get(m.productId);
      const fromWh = m.fromWarehouseId
        ? warehouseMap.get(m.fromWarehouseId)
        : null;
      const toWh = m.toWarehouseId ? warehouseMap.get(m.toWarehouseId) : null;
      return {
        id: m.id,
        referenceNo: m.referenceNo,
        type: m.type,
        sku: prod?.sku || "UNKNOWN",
        productName: prod?.name || "Deleted Product",
        fromWarehouse: fromWh ? `${fromWh.code} (${fromWh.name})` : null,
        toWarehouse: toWh ? `${toWh.code} (${toWh.name})` : null,
        quantity: m.quantity,
        performedBy: m.performedBy,
        createdAt: m.createdAt,
      };
    });

    const pendingPOs = allPOs.filter(
      (po) => po.status === "pending" || po.status === "in_transit"
    );

    const totalCapacity = allWarehouses.reduce((sum, w) => sum + w.capacity, 0);

    return NextResponse.json({
      kpis: {
        totalUnits,
        totalCostValuation,
        totalRetailValuation,
        totalSkus: allProducts.length,
        activeWarehouses: allWarehouses.filter((w) => w.status === "active")
          .length,
        totalWarehouses: allWarehouses.length,
        overallUtilizationPct:
          totalCapacity > 0 ? Math.round((totalUnits / totalCapacity) * 100) : 0,
        lowStockCount,
        outOfStockCount,
        pendingPoCount: pendingPOs.length,
        pendingPoUnits: pendingPOs.reduce((sum, po) => sum + po.quantity, 0),
      },
      warehouseUtilization,
      movementSeries: dayBuckets,
      categoryBreakdown: Array.from(categoryStats.values()).sort(
        (a, b) => b.valuation - a.valuation
      ),
      lowStockAlerts,
      recentMovements,
      database: getDbInfo(),
    });
  } catch (error) {
    console.error("Dashboard GET error:", error);
    return NextResponse.json(
      { error: "Failed to load dashboard metrics" },
      { status: 500 }
    );
  }
}
