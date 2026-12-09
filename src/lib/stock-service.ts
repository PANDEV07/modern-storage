import { and, eq } from "drizzle-orm";
import { metric } from "@vercel/functions";
import type { AppDatabase } from "@/db";
import {
  products,
  stockLevels,
  stockMovements,
  stockOpnameItems,
  stockOpnames,
} from "@/db/schema";
import { generateDocNumber } from "@/lib/format";

export interface StockInInput {
  warehouseId: number;
  supplierId: number;
  referenceNo: string;
  date?: string;
  notes?: string;
  createdById: number;
  items: Array<{ productId: number; qty: number }>;
}

export interface StockOutInput {
  warehouseId: number;
  reason: string;
  referenceNo: string;
  date?: string;
  notes?: string;
  createdById: number;
  items: Array<{ productId: number; qty: number }>;
}

export interface StockOpnameInput {
  warehouseId: number;
  notes?: string;
  createdById: number;
  items: Array<{ productId: number; physicalQty: number }>;
}

function resolveTimestamp(dateStr?: string): string {
  if (!dateStr) return new Date().toISOString();
  if (dateStr.length === 10) {
    // yyyy-mm-dd -> set ke waktu saat ini WIB agar urutan kronologis akurat
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    return new Date(`${dateStr}T${hh}:${mm}:${ss}+07:00`).toISOString();
  }
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime())
    ? new Date().toISOString()
    : parsed.toISOString();
}

export async function recordStockIn(db: AppDatabase, input: StockInInput) {
  const startedAt = performance.now();
  if (!input.items.length) {
    throw new Error("Minimal 1 baris barang harus diisi.");
  }

  const createdAt = resolveTimestamp(input.date);

  try {
    const result = await db.transaction(async (tx) => {
      const inserted = [];

      for (const item of input.items) {
        if (!Number.isInteger(item.qty) || item.qty <= 0) {
          throw new Error("Jumlah barang masuk harus lebih dari 0.");
        }

        const [prod] = await tx
          .select()
          .from(products)
          .where(eq(products.id, item.productId))
          .limit(1);

        if (!prod) {
          throw new Error(`Barang dengan ID ${item.productId} tidak ditemukan.`);
        }

        const [existing] = await tx
          .select()
          .from(stockLevels)
          .where(
            and(
              eq(stockLevels.productId, item.productId),
              eq(stockLevels.warehouseId, input.warehouseId)
            )
          )
          .limit(1);

        if (existing) {
          await tx
            .update(stockLevels)
            .set({
              qty: existing.qty + item.qty,
              updatedAt: createdAt,
            })
            .where(eq(stockLevels.id, existing.id));
        } else {
          await tx.insert(stockLevels).values({
            productId: item.productId,
            warehouseId: input.warehouseId,
            qty: item.qty,
            updatedAt: createdAt,
          });
        }

        const [mov] = await tx
          .insert(stockMovements)
          .values({
            type: "IN",
            productId: item.productId,
            warehouseId: input.warehouseId,
            qty: item.qty,
            referenceNo: input.referenceNo.trim(),
            reason: "Barang Masuk",
            notes: input.notes?.trim() || "",
            supplierId: input.supplierId,
            createdById: input.createdById,
            createdAt,
          })
          .returning();

        inserted.push(mov);
      }

      return inserted;
    });

    metric("stock.movements.in", 1, { outcome: "success" });
    metric("stock.movements.duration_ms", Math.round(performance.now() - startedAt), {
      type: "IN",
    });

    return result;
  } catch (err) {
    metric("stock.movements.in", 1, { outcome: "error" });
    throw err;
  }
}

export async function recordStockOut(db: AppDatabase, input: StockOutInput) {
  const startedAt = performance.now();
  if (!input.items.length) {
    throw new Error("Minimal 1 baris barang harus diisi.");
  }

  const createdAt = resolveTimestamp(input.date);

  try {
    const result = await db.transaction(async (tx) => {
      // Validasi stok kumulatif per produk dulu agar tidak pernah negatif
      const totalRequested = new Map<number, number>();
      for (const item of input.items) {
        if (!Number.isInteger(item.qty) || item.qty <= 0) {
          throw new Error("Jumlah barang keluar harus lebih dari 0.");
        }
        totalRequested.set(
          item.productId,
          (totalRequested.get(item.productId) || 0) + item.qty
        );
      }

      for (const [productId, reqQty] of totalRequested.entries()) {
        const [prod] = await tx
          .select()
          .from(products)
          .where(eq(products.id, productId))
          .limit(1);

        if (!prod) {
          throw new Error(`Barang dengan ID ${productId} tidak ditemukan.`);
        }

        const [level] = await tx
          .select()
          .from(stockLevels)
          .where(
            and(
              eq(stockLevels.productId, productId),
              eq(stockLevels.warehouseId, input.warehouseId)
            )
          )
          .limit(1);

        const available = level?.qty ?? 0;
        if (available < reqQty) {
          throw new Error(
            `Stok tidak mencukupi untuk ${prod.sku} (${prod.name}). Tersedia: ${available}, diminta: ${reqQty}.`
          );
        }
      }

      const inserted = [];
      for (const item of input.items) {
        const [level] = await tx
          .select()
          .from(stockLevels)
          .where(
            and(
              eq(stockLevels.productId, item.productId),
              eq(stockLevels.warehouseId, input.warehouseId)
            )
          )
          .limit(1);

        const nextQty = (level?.qty ?? 0) - item.qty;
        if (nextQty < 0) {
          throw new Error("Stok tidak boleh bernilai negatif.");
        }

        await tx
          .update(stockLevels)
          .set({ qty: nextQty, updatedAt: createdAt })
          .where(eq(stockLevels.id, level!.id));

        const [mov] = await tx
          .insert(stockMovements)
          .values({
            type: "OUT",
            productId: item.productId,
            warehouseId: input.warehouseId,
            qty: item.qty,
            referenceNo: input.referenceNo.trim(),
            reason: input.reason,
            notes: input.notes?.trim() || "",
            supplierId: null,
            createdById: input.createdById,
            createdAt,
          })
          .returning();

        inserted.push(mov);
      }

      return inserted;
    });

    metric("stock.movements.out", 1, { outcome: "success" });
    metric("stock.movements.duration_ms", Math.round(performance.now() - startedAt), {
      type: "OUT",
    });

    return result;
  } catch (err) {
    metric("stock.movements.out", 1, { outcome: "error" });
    throw err;
  }
}

export async function applyStockOpname(
  db: AppDatabase,
  input: StockOpnameInput
) {
  const startedAt = performance.now();
  if (!input.items.length) {
    throw new Error("Minimal 1 barang harus dihitung untuk stok opname.");
  }

  const createdAt = new Date().toISOString();
  const opnameNo = generateDocNumber("OPN");

  try {
    const result = await db.transaction(async (tx) => {
      const [opname] = await tx
        .insert(stockOpnames)
        .values({
          opnameNo,
          warehouseId: input.warehouseId,
          notes: input.notes?.trim() || "",
          createdById: input.createdById,
          createdAt,
        })
        .returning();

      let adjustedCount = 0;
      const opnameItemRows = [];

      for (const item of input.items) {
        if (!Number.isInteger(item.physicalQty) || item.physicalQty < 0) {
          throw new Error("Hitungan fisik tidak boleh negatif.");
        }

        const [existing] = await tx
          .select()
          .from(stockLevels)
          .where(
            and(
              eq(stockLevels.productId, item.productId),
              eq(stockLevels.warehouseId, input.warehouseId)
            )
          )
          .limit(1);

        const systemQty = existing?.qty ?? 0;
        const diffQty = item.physicalQty - systemQty;

        const [savedItem] = await tx
          .insert(stockOpnameItems)
          .values({
            opnameId: opname.id,
            productId: item.productId,
            systemQty,
            physicalQty: item.physicalQty,
            diffQty,
          })
          .returning();

        opnameItemRows.push(savedItem);

        if (diffQty !== 0) {
          adjustedCount += 1;

          if (existing) {
            await tx
              .update(stockLevels)
              .set({ qty: item.physicalQty, updatedAt: createdAt })
              .where(eq(stockLevels.id, existing.id));
          } else {
            await tx.insert(stockLevels).values({
              productId: item.productId,
              warehouseId: input.warehouseId,
              qty: item.physicalQty,
              updatedAt: createdAt,
            });
          }

          await tx.insert(stockMovements).values({
            type: "ADJUSTMENT",
            productId: item.productId,
            warehouseId: input.warehouseId,
            qty: diffQty,
            referenceNo: opnameNo,
            reason: "Stok Opname",
            notes:
              input.notes?.trim() ||
              `Penyesuaian fisik (sistem: ${systemQty}, fisik: ${item.physicalQty})`,
            supplierId: null,
            createdById: input.createdById,
            createdAt,
          });
        }
      }

      return {
        opname,
        items: opnameItemRows,
        adjustedCount,
      };
    });

    metric("stock.opname.applied", 1, { outcome: "success" });
    metric("stock.movements.duration_ms", Math.round(performance.now() - startedAt), {
      type: "ADJUSTMENT",
    });

    return result;
  } catch (err) {
    metric("stock.opname.applied", 1, { outcome: "error" });
    throw err;
  }
}
