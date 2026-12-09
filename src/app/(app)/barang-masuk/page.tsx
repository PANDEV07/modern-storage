"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { z } from "zod";
import {
  formatDateTimeID,
  formatNumber,
  formatRupiah,
  generateDocNumber,
  todayJakartaInput,
} from "@/lib/format";
import { stockInSchema } from "@/lib/validators";
import type { UserRole } from "@/db/schema";

interface OptionWarehouse {
  id: number;
  code: string;
  name: string;
}

interface OptionSupplier {
  id: number;
  name: string;
}

interface OptionProduct {
  id: number;
  sku: string;
  name: string;
  rackLocation: string;
  buyPrice: number;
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
  supplierName: string;
  qty: number;
  notes: string;
  createdByName: string;
}

type StockInFormValues = z.input<typeof stockInSchema>;

function BarangMasukContent() {
  const searchParams = useSearchParams();
  const [role, setRole] = useState<UserRole>("VIEWER");
  const [warehouses, setWarehouses] = useState<OptionWarehouse[]>([]);
  const [suppliers, setSuppliers] = useState<OptionSupplier[]>([]);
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
  } = useForm<StockInFormValues>({
    resolver: zodResolver(stockInSchema),
    defaultValues: {
      warehouseId: 1,
      supplierId: 1,
      referenceNo: generateDocNumber("BM"),
      date: todayJakartaInput(),
      notes: "",
      items: [{ productId: 1, qty: 10 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items",
  });

  const watchedItems = watch("items");
  const prodMap = new Map(products.map((p) => [p.id, p]));

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/mutasi?type=IN", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setRole(json.role || "VIEWER");
      setWarehouses(json.warehouses || []);
      setSuppliers(json.suppliers || []);
      setProducts(json.products || []);
      setHistory(json.history || []);

      const preProdId = Number(searchParams.get("productId"));
      const preWhId = Number(searchParams.get("warehouseId"));
      const defaultWh =
        (preWhId && json.warehouses?.some((w: OptionWarehouse) => w.id === preWhId)
          ? preWhId
          : json.warehouses?.[0]?.id) || 1;
      const defaultProd =
        (preProdId && json.products?.some((p: OptionProduct) => p.id === preProdId)
          ? preProdId
          : json.products?.[0]?.id) || 1;

      reset({
        warehouseId: defaultWh,
        supplierId: json.suppliers?.[0]?.id || 1,
        referenceNo: generateDocNumber("BM"),
        date: todayJakartaInput(),
        notes: "",
        items: [{ productId: defaultProd, qty: 20 }],
      });
    } finally {
      setLoading(false);
    }
  }, [reset, searchParams]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onSubmit = async (values: StockInFormValues) => {
    setBanner(null);
    const res = await fetch("/api/mutasi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "IN", ...values }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner({
        type: "err",
        text: json.error || "Gagal menyimpan transaksi barang masuk.",
      });
      return;
    }

    setBanner({
      type: "ok",
      text: `Transaksi ${values.referenceNo} berhasil disimpan (${values.items.length} baris barang). Stok telah diperbarui.`,
    });
    await loadData();
  };

  const canTransact = role === "ADMIN" || role === "STAFF_GUDANG";

  const estimasiTotal = (watchedItems || []).reduce((sum, row) => {
    const p = prodMap.get(Number(row.productId));
    return sum + (p ? p.buyPrice * (Number(row.qty) || 0) : 0);
  }, 0);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D9D9D2] pb-5">
        <h1 className="text-2xl font-bold text-[#1D2430]">Barang Masuk</h1>
        <p className="mt-1 text-sm text-[#4A5568]">
          Catat penerimaan barang dari pemasok. Setiap baris transaksi otomatis
          menambah saldo stok gudang secara transaksional.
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
          Pencatatan transaksi barang masuk hanya dapat dilakukan oleh{" "}
          <strong>Admin</strong> atau <strong>Staf Gudang</strong>.
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="card-panel space-y-5 p-5">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="bm-gudang"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Gudang Tujuan *
              </label>
              <select
                id="bm-gudang"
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
                htmlFor="bm-pemasok"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Pemasok *
              </label>
              <select
                id="bm-pemasok"
                {...register("supplierId")}
                className="input-field"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="bm-dokumen"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Nomor Dokumen / Surat Jalan *
              </label>
              <input
                id="bm-dokumen"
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
                htmlFor="bm-tanggal"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Tanggal Transaksi *
              </label>
              <input
                id="bm-tanggal"
                type="date"
                {...register("date")}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="bm-catatan"
              className="mb-1 block text-xs font-semibold text-[#1D2430]"
            >
              Catatan Penerimaan
            </label>
            <input
              id="bm-catatan"
              {...register("notes")}
              placeholder="Contoh: Pengiriman PO bulanan, kondisi kardus baik"
              className="input-field"
            />
          </div>

          {/* Baris Barang Multi-Item */}
          <div className="space-y-3 border-t border-[#D9D9D2] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#1D2430]">
                Daftar Barang Diterima ({fields.length} baris)
              </h2>
              <button
                type="button"
                onClick={() =>
                  append({ productId: products[0]?.id || 1, qty: 10 })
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
                    <th className="w-36 px-3 py-2.5">Jumlah Masuk</th>
                    <th className="w-40 px-3 py-2.5 text-right">Harga Beli</th>
                    <th className="w-44 px-3 py-2.5 text-right">Subtotal</th>
                    <th className="w-16 px-3 py-2.5 text-right">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9D9D2]">
                  {fields.map((field, idx) => {
                    const selectedProd = prodMap.get(
                      Number(watchedItems?.[idx]?.productId)
                    );
                    const qtyNum = Number(watchedItems?.[idx]?.qty) || 0;
                    const subtotal = (selectedProd?.buyPrice || 0) * qtyNum;

                    return (
                      <tr key={field.id}>
                        <td className="px-3 py-2.5">
                          <label
                            htmlFor={`in-prod-${idx}`}
                            className="sr-only"
                          >
                            Pilih barang baris {idx + 1}
                          </label>
                          <select
                            id={`in-prod-${idx}`}
                            {...register(`items.${idx}.productId`)}
                            className="input-field"
                          >
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.sku} — {p.name} (Rak {p.rackLocation})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2.5">
                          <label htmlFor={`in-qty-${idx}`} className="sr-only">
                            Jumlah baris {idx + 1}
                          </label>
                          <input
                            id={`in-qty-${idx}`}
                            type="number"
                            min={1}
                            {...register(`items.${idx}.qty`)}
                            className="input-field text-right tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right text-xs whitespace-nowrap tabular-nums text-[#4A5568]">
                          {formatRupiah(selectedProd?.buyPrice || 0)} /{" "}
                          {selectedProd?.unitSymbol || "pcs"}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold whitespace-nowrap tabular-nums text-[#1D2430]">
                          {formatRupiah(subtotal)}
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

          <div className="flex flex-col items-start justify-between gap-3 border-t border-[#D9D9D2] pt-4 sm:flex-row sm:items-center">
            <div className="text-sm text-[#4A5568]">
              Estimasi Nilai Barang Masuk:{" "}
              <strong className="text-base text-[#1D2430] tabular-nums">
                {formatRupiah(estimasiTotal)}
              </strong>
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary"
            >
              {isSubmitting ? "Menyimpan..." : "Simpan Transaksi Barang Masuk"}
            </button>
          </div>
        </form>
      )}

      {/* Riwayat Barang Masuk */}
      <section className="card-panel">
        <div className="border-b border-[#D9D9D2] px-5 py-3.5">
          <h2 className="text-base font-semibold text-[#1D2430]">
            Riwayat Barang Masuk Terakhir
          </h2>
          <p className="text-xs text-[#4A5568]">
            Transaksi yang tersimpan bersifat permanen dan tidak dapat diubah.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold text-[#1D2430]">
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">No. Dokumen</th>
                <th className="px-4 py-3">Barang</th>
                <th className="px-4 py-3">Gudang</th>
                <th className="px-4 py-3">Pemasok</th>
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
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs font-semibold text-[#1F5F8B]">
                      {h.sku}
                    </span>{" "}
                    {h.productName}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4A5568]">
                    {h.warehouseName}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4A5568]">
                    {h.supplierName}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold whitespace-nowrap tabular-nums text-[#1E5E3A]">
                    +{formatNumber(h.qty)} {h.unitSymbol}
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

export default function BarangMasukPage() {
  return (
    <Suspense
      fallback={
        <div className="card-panel p-6 text-sm text-[#4A5568]">
          Memuat halaman Barang Masuk...
        </div>
      }
    >
      <BarangMasukContent />
    </Suspense>
  );
}
