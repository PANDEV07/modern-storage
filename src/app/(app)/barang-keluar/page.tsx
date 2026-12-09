"use client";

import { useCallback, useEffect, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { z } from "zod";
import {
  formatDateTimeID,
  formatNumber,
  generateDocNumber,
  todayJakartaInput,
} from "@/lib/format";
import { OUT_REASONS, stockOutSchema } from "@/lib/validators";
import type { UserRole } from "@/db/schema";

interface OptionWarehouse {
  id: number;
  code: string;
  name: string;
}

interface OptionProduct {
  id: number;
  sku: string;
  name: string;
  rackLocation: string;
  unitSymbol: string;
  stockByWarehouse: Record<number, number>;
}

interface HistoryRow {
  id: number;
  createdAt: string;
  referenceNo: string;
  sku: string;
  productName: string;
  unitSymbol: string;
  warehouseName: string;
  reason: string;
  notes: string;
  qty: number;
  createdByName: string;
}

type StockOutFormValues = z.input<typeof stockOutSchema>;

export default function BarangKeluarPage() {
  const [role, setRole] = useState<UserRole>("VIEWER");
  const [warehouses, setWarehouses] = useState<OptionWarehouse[]>([]);
  const [products, setProducts] = useState<OptionProduct[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<StockOutFormValues>({
    resolver: zodResolver(stockOutSchema),
    defaultValues: {
      warehouseId: 1,
      reason: "Penjualan",
      referenceNo: generateDocNumber("BK"),
      date: todayJakartaInput(),
      notes: "",
      items: [{ productId: 1, qty: 1 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items",
  });

  const watchedWhId = Number(watch("warehouseId"));
  const watchedItems = watch("items");
  const prodMap = new Map(products.map((p) => [p.id, p]));

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/mutasi?type=OUT", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setRole(json.role || "VIEWER");
      setWarehouses(json.warehouses || []);
      setProducts(json.products || []);
      setHistory(json.history || []);

      reset({
        warehouseId: json.warehouses?.[0]?.id || 1,
        reason: "Penjualan",
        referenceNo: generateDocNumber("BK"),
        date: todayJakartaInput(),
        notes: "",
        items: [{ productId: json.products?.[0]?.id || 1, qty: 1 }],
      });
    } finally {
      setLoading(false);
    }
  }, [reset]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onSubmit = async (values: StockOutFormValues) => {
    setBanner(null);
    const res = await fetch("/api/mutasi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "OUT", ...values }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner({
        type: "err",
        text: json.error || "Transaksi barang keluar ditolak.",
      });
      return;
    }

    setBanner({
      type: "ok",
      text: `Transaksi ${values.referenceNo} berhasil dicatat (${values.items.length} baris barang). Stok telah dikurangi.`,
    });
    await loadData();
  };

  const canTransact = role === "ADMIN" || role === "STAFF_GUDANG";

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D9D9D2] pb-5">
        <h1 className="text-2xl font-bold text-[#1D2430]">Barang Keluar</h1>
        <p className="mt-1 text-sm text-[#4A5568]">
          Catat pengeluaran stok untuk penjualan, pemakaian internal, barang
          rusak, atau retur. Sistem menolak transaksi jika stok tidak mencukupi.
        </p>
      </div>

      {banner ? (
        <div
          role="alert"
          className={`rounded-[4px] border px-4 py-3 text-sm font-medium ${
            banner.type === "ok"
              ? "border-[#1E5E3A] bg-[#E3F1E8] text-[#1E5E3A]"
              : "border-[#8A1F17] bg-[#FBE3E0] text-[#8A1F17]"
          }`}
        >
          {banner.text}
        </div>
      ) : null}

      {!loading && !canTransact ? (
        <div className="card-panel p-5 text-sm text-[#4A5568]">
          Akun Anda memiliki peran <strong>Viewer</strong> (hanya baca).
          Pencatatan transaksi barang keluar hanya dapat dilakukan oleh{" "}
          <strong>Admin</strong> atau <strong>Staf Gudang</strong>.
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="card-panel space-y-5 p-5">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="bk-gudang"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Gudang Asal *
              </label>
              <select
                id="bk-gudang"
                {...register("warehouseId")}
                className="input-field"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="bk-alasan"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Alasan Pengeluaran *
              </label>
              <select
                id="bk-alasan"
                {...register("reason")}
                className="input-field"
              >
                {OUT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="bk-dokumen"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Nomor Dokumen *
              </label>
              <input
                id="bk-dokumen"
                {...register("referenceNo")}
                className="input-field font-mono"
              />
              {errors.referenceNo ? (
                <p className="mt-1 text-xs text-[#8A1F17]">
                  {errors.referenceNo.message}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="bk-tanggal"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Tanggal Transaksi *
              </label>
              <input
                id="bk-tanggal"
                type="date"
                {...register("date")}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="bk-catatan"
              className="mb-1 block text-xs font-semibold text-[#1D2430]"
            >
              Catatan Pengeluaran
            </label>
            <input
              id="bk-catatan"
              {...register("notes")}
              placeholder="Contoh: Pengiriman pesanan cabang Bekasi"
              className="input-field"
            />
          </div>

          {/* Multi-Baris Barang */}
          <div className="space-y-3 border-t border-[#D9D9D2] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#1D2430]">
                Daftar Barang Keluar ({fields.length} baris)
              </h2>
              <button
                type="button"
                onClick={() =>
                  append({ productId: products[0]?.id || 1, qty: 1 })
                }
                className="btn-secondary min-h-[44px] px-3 text-xs"
              >
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                Tambah Baris Barang
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-y border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold text-[#1D2430]">
                    <th className="px-3 py-2.5">Barang (SKU &amp; Nama)</th>
                    <th className="w-36 px-3 py-2.5 text-right">
                      Stok Tersedia
                    </th>
                    <th className="w-36 px-3 py-2.5">Jumlah Keluar</th>
                    <th className="w-16 px-3 py-2.5 text-right">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9D9D2]">
                  {fields.map((field, idx) => {
                    const selectedProd = prodMap.get(
                      Number(watchedItems?.[idx]?.productId)
                    );
                    const available =
                      selectedProd?.stockByWarehouse[watchedWhId] ?? 0;
                    const reqQty = Number(watchedItems?.[idx]?.qty) || 0;
                    const over = reqQty > available;

                    return (
                      <tr key={field.id}>
                        <td className="px-3 py-2.5">
                          <label
                            htmlFor={`out-prod-${idx}`}
                            className="sr-only"
                          >
                            Pilih barang baris {idx + 1}
                          </label>
                          <select
                            id={`out-prod-${idx}`}
                            {...register(`items.${idx}.productId`)}
                            className="input-field"
                          >
                            {products.map((p) => {
                              const avail = p.stockByWarehouse[watchedWhId] ?? 0;
                              return (
                                <option key={p.id} value={p.id}>
                                  {p.sku} — {p.name} (Stok: {avail}{" "}
                                  {p.unitSymbol})
                                </option>
                              );
                            })}
                          </select>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                          <span
                            className={
                              available === 0
                                ? "font-semibold text-[#8A1F17]"
                                : "text-[#1D2430]"
                            }
                          >
                            {formatNumber(available)}{" "}
                            {selectedProd?.unitSymbol || "pcs"}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <label htmlFor={`out-qty-${idx}`} className="sr-only">
                            Jumlah keluar baris {idx + 1}
                          </label>
                          <input
                            id={`out-qty-${idx}`}
                            type="number"
                            min={1}
                            {...register(`items.${idx}.qty`)}
                            className={`input-field text-right tabular-nums ${
                              over ? "border-[#8A1F17] bg-[#FBE3E0]/40" : ""
                            }`}
                          />
                          {over ? (
                            <p className="mt-1 text-xs font-medium text-[#8A1F17]">
                              Melebihi stok tersedia
                            </p>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={fields.length === 1}
                            onClick={() => remove(idx)}
                            aria-label={`Hapus baris ${idx + 1}`}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] border border-[#D9D9D2] text-[#8A1F17] hover:bg-[#FBE3E0] disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end border-t border-[#D9D9D2] pt-4">
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary"
            >
              {isSubmitting
                ? "Memproses..."
                : "Simpan Transaksi Barang Keluar"}
            </button>
          </div>
        </form>
      )}

      {/* Riwayat Barang Keluar */}
      <section className="card-panel">
        <div className="border-b border-[#D9D9D2] px-5 py-3.5">
          <h2 className="text-base font-semibold text-[#1D2430]">
            Riwayat Barang Keluar Terakhir
          </h2>
          <p className="text-xs text-[#4A5568]">
            Koreksi atas kesalahan input hanya dapat dilakukan melalui transaksi
            baru atau Stok Opname.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold text-[#1D2430]">
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">No. Dokumen</th>
                <th className="px-4 py-3">Alasan</th>
                <th className="px-4 py-3">Barang</th>
                <th className="px-4 py-3">Gudang</th>
                <th className="px-4 py-3 text-right">Jumlah</th>
                <th className="px-4 py-3">Petugas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9D9D2]">
              {history.map((h) => (
                <tr key={h.id} className="hover:bg-[#F5F5F2]/60">
                  <td className="px-4 py-3 text-xs whitespace-nowrap tabular-nums">
                    {formatDateTimeID(h.createdAt)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#4A5568]">
                    {h.referenceNo}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#1D2430]">
                    {h.reason}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs font-semibold text-[#1F5F8B]">
                      {h.sku}
                    </span>{" "}
                    {h.productName}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4A5568]">
                    {h.warehouseName}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold whitespace-nowrap tabular-nums text-[#8A1F17]">
                    -{formatNumber(h.qty)} {h.unitSymbol}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4A5568]">
                    {h.createdByName}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
