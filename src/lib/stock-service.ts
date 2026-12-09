import { and, eq } from "drizzle-orm";
import { metric } from "@vercel/functions";
import { getDb } from "@/db";
import { products, stockMovements, warehouseStock } from "@/db/schema";
import { generateReference } from "@/lib/format";

export interface StockMovementInput {
  type: "inbound" | "outbound" | "transfer" | "adjustment";
  productId: number;
  fromWarehouseId?: number | null;
  toWarehouseId?: number | null;
  quantity: number; // positive for inbound/outbound/transfer; signed non-zero for adjustment
  notes?: string;
  referenceNo?: string;
  performedBy: string;
}

async function upsertWarehouseStock(
  warehouseId: number,
  productId: number,
  delta: number,
  defaultRack: string
) {
  const db = await getDb();
  const now = new Date().toISOString();

  const existing = await db
    .select()
    .from(warehouseStock)
    .where(
      and(
        eq(warehouseStock.warehouseId, warehouseId),
        eq(warehouseStock.productId, productId)
      )
    )
    .limit(1);

  if (existing.length === 0) {
    const nextQty = delta;
    if (nextQty < 0) {
      throw new Error("Insufficient stock in selected warehouse");
    }
    await db.insert(warehouseStock).values({
      warehouseId,
      productId,
      quantity: nextQty,
      rackCode: defaultRack,
      updatedAt: now,
    });
    return nextQty;
  }

  const nextQty = existing[0].quantity + delta;
  if (nextQty < 0) {
    throw new Error(
      `Insufficient stock in warehouse (available: ${existing[0].quantity}, requested change: ${delta})`
    );
  }

  await db
    .update(warehouseStock)
    .set({ quantity: nextQty, updatedAt: now })
    .where(eq(warehouseStock.id, existing[0].id));

  return nextQty;
}

export async function recordStockMovement(input: StockMovementInput) {
  const startedAt = performance.now();
  const db = await getDb();

  try {
    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.id, input.productId))
      .limit(1);

    if (!product) {
      throw new Error("Product not found");
    }

    if (input.quantity === 0) {
      throw new Error("Quantity cannot be zero");
    }

    if (input.type !== "adjustment" && input.quantity < 0) {
      throw new Error("Quantity must be positive");
    }

    const prefixMap = {
      inbound: "IN",
      outbound: "OUT",
      transfer: "TRF",
      adjustment: "ADJ",
    } as const;

    const refNo =
      input.referenceNo?.trim() || generateReference(prefixMap[input.type]);

    if (input.type === "inbound") {
      if (!input.toWarehouseId) {
        throw new Error("Destination warehouse is required for inbound");
      }
      await upsertWarehouseStock(
        input.toWarehouseId,
        input.productId,
        input.quantity,
        product.aisleLocation
      );
    } else if (input.type === "outbound") {
      if (!input.fromWarehouseId) {
        throw new Error("Source warehouse is required for outbound");
      }
      await upsertWarehouseStock(
        input.fromWarehouseId,
        input.productId,
        -input.quantity,
        product.aisleLocation
      );
    } else if (input.type === "transfer") {
      if (!input.fromWarehouseId || !input.toWarehouseId) {
        throw new Error(
          "Both source and destination warehouses are required for transfer"
        );
      }
      if (input.fromWarehouseId === input.toWarehouseId) {
        throw new Error("Source and destination warehouse must be different");
      }
      // Deduct first to validate stock availability
      await upsertWarehouseStock(
        input.fromWarehouseId,
        input.productId,
        -input.quantity,
        product.aisleLocation
      );
      await upsertWarehouseStock(
        input.toWarehouseId,
        input.productId,
        input.quantity,
        product.aisleLocation
      );
    } else if (input.type === "adjustment") {
      const targetWh = input.toWarehouseId || input.fromWarehouseId;
      if (!targetWh) {
        throw new Error("Warehouse is required for stock adjustment");
      }
      await upsertWarehouseStock(
        targetWh,
        input.productId,
        input.quantity,
        product.aisleLocation
      );
    }

    const [created] = await db
      .insert(stockMovements)
      .values({
        referenceNo: refNo,
        type: input.type,
        productId: input.productId,
        fromWarehouseId:
          input.type === "outbound" || input.type === "transfer"
            ? input.fromWarehouseId ?? null
            : null,
        toWarehouseId:
          input.type === "inbound" ||
          input.type === "transfer" ||
          input.type === "adjustment"
            ? input.toWarehouseId ?? input.fromWarehouseId ?? null
            : null,
        quantity: input.quantity,
        unitCost: product.costPrice,
        notes: input.notes?.trim() || "",
        performedBy: input.performedBy,
        createdAt: new Date().toISOString(),
      })
      .returning();

    metric("inventory.movements.recorded", 1, {
      type: input.type,
      outcome: "success",
    });
    metric(
      "inventory.movements.duration_ms",
      Math.round(performance.now() - startedAt),
      { type: input.type }
    );

    return created;
  } catch (err) {
    metric("inventory.movements.recorded", 1, {
      type: input.type,
      outcome: "error",
    });
    throw err;
  }
}
