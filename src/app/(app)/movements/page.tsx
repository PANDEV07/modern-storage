"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  SlidersHorizontal,
  Plus,
  Download,
  Search,
} from "lucide-react";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { Modal } from "@/components/Modal";

interface MovementRow {
  id: number;
  referenceNo: string;
  type: "inbound" | "outbound" | "transfer" | "adjustment";
  sku: string;
  productName: string;
  unit: string;
  fromWarehouseCode: string | null;
  fromWarehouseName: string | null;
  toWarehouseCode: string | null;
  toWarehouseName: string | null;
  quantity: number;
  unitCost: number;
  totalValue: number;
  notes: string;
  performedBy: string;
  createdAt: string;
}

interface OptionProduct {
  id: number;
  sku: string;
  name: string;
  unit: string;
}

interface OptionWarehouse {
  id: number;
  code: string;
  name: string;
  status: string;
}

const TYPE_LABELS: Record<
  "all" | "inbound" | "outbound" | "transfer" | "adjustment",
  string
> = {
  all: "Semua",
  inbound: "Masuk (Inbound)",
  outbound: "Keluar (Outbound)",
  transfer: "Transfer",
  adjustment: "Penyesuaian",
};

function MovementsContent() {
  const searchParams = useSearchParams();
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [products, setProducts] = useState<OptionProduct[]>([]);
  const [warehouses, setWarehouses] = useState<OptionWarehouse[]>([]);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState("all");
  const [warehouseFilter, setWarehouseFilter] = useState("");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    type: "inbound" as "inbound" | "outbound" | "transfer" | "adjustment",
    productId: "",
    fromWarehouseId: "",
    toWarehouseId: "",
    quantity: "50",
    referenceNo: "",
    notes: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== "all") params.set("type", typeFilter);
      if (warehouseFilter) params.set("warehouseId", warehouseFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/movements?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setMovements(json.movements || []);
        setProducts(json.products || []);
        setWarehouses(json.warehouses || []);
        setForm((prev) => ({
          ...prev,
          productId:
            prev.productId ||
            (json.products?.[0] ? String(json.products[0].id) : ""),
          fromWarehouseId:
            prev.fromWarehouseId ||
            (json.warehouses?.[0] ? String(json.warehouses[0].id) : ""),
          toWarehouseId:
            prev.toWarehouseId ||
            (json.warehouses?.[1]
              ? String(json.warehouses[1].id)
              : json.warehouses?.[0]
                ? String(json.warehouses[0].id)
                : ""),
        }));
      }
    } finally {
      setLoading(false);
    }
  }, [typeFilter, warehouseFilter, search]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadData();
    }, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setModalOpen(true);
    }
  }, [searchParams]);

  async function handleRecord(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        type: form.type,
        productId: Number(form.productId),
        fromWarehouseId:
          form.type === "outbound" || form.type === "transfer"
            ? Number(form.fromWarehouseId)
            : null,
        toWarehouseId:
          form.type === "inbound" ||
          form.type === "transfer" ||
          form.type === "adjustment"
            ? Number(form.toWarehouseId)
            : null,
        quantity: Number(form.quantity),
        referenceNo: form.referenceNo || undefined,
        notes: form.notes,
      };

      const res = await fetch("/api/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal mencatat pergerakan stok");
        return;
      }

      setModalOpen(false);
      setForm((prev) => ({ ...prev, referenceNo: "", notes: "" }));
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Riwayat Pergerakan Stok
          </h2>
          <p className="text-sm text-slate-500">
            Catatan lengkap barang masuk, pengiriman ke gerai, transfer
            antar-gudang, dan penyesuaian stock opname.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/api/reports/export?type=movements"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Ekspor CSV
          </a>
          <button
            type="button"
            onClick={() => {
              setError("");
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Catat Pergerakan
          </button>
        </div>
      </div>

      {/* Filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(["all", "inbound", "outbound", "transfer", "adjustment"] as const).map(
            (t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  typeFilter === t
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {TYPE_LABELS[t]}
              </button>
            )
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            value={warehouseFilter}
            onChange={(e) => setWarehouseFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="">Semua Gudang</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.code} — {w.name}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari no. ref, SKU, petugas..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2 pr-3 pl-9 text-sm outline-none focus:border-indigo-500 focus:bg-white sm:w-56"
            />
          </div>
        </div>
      </div>

      {/* Tabel */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3.5">Referensi & Waktu</th>
                <th className="px-4 py-3.5">Tipe</th>
                <th className="px-4 py-3.5">Produk</th>
                <th className="px-4 py-3.5">Rute</th>
                <th className="px-4 py-3.5 text-right">Jumlah</th>
                <th className="px-4 py-3.5 text-right">Estimasi Nilai</th>
                <th className="px-5 py-3.5">Petugas & Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && movements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    Memuat riwayat pergerakan stok...
                  </td>
                </tr>
              ) : movements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    Tidak ada transaksi pergerakan stok yang sesuai filter.
                  </td>
                </tr>
              ) : (
                movements.map((m) => {
                  const badge = {
                    inbound: {
                      cls: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20",
                      icon: ArrowDownLeft,
                      sign: "+",
                      label: "Masuk",
                    },
                    outbound: {
                      cls: "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20",
                      icon: ArrowUpRight,
                      sign: "-",
                      label: "Keluar",
                    },
                    transfer: {
                      cls: "bg-sky-50 text-sky-700 ring-1 ring-sky-600/20",
                      icon: ArrowLeftRight,
                      sign: "",
                      label: "Transfer",
                    },
                    adjustment: {
                      cls: "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20",
                      icon: SlidersHorizontal,
                      sign: m.quantity > 0 ? "+" : "",
                      label: "Opname",
                    },
                  }[m.type];

                  const Icon = badge.icon;

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="font-mono text-xs font-bold text-slate-800">
                          {m.referenceNo}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {formatDateTime(m.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                        >
                          <Icon className="h-3 w-3" />
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">
                          {m.productName}
                        </div>
                        <div className="font-mono text-xs text-indigo-700">
                          {m.sku}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {m.type === "inbound" ? (
                          <span>
                            Supplier →{" "}
                            <strong className="font-mono text-slate-800">
                              {m.toWarehouseCode}
                            </strong>
                          </span>
                        ) : m.type === "outbound" ? (
                          <span>
                            <strong className="font-mono text-slate-800">
                              {m.fromWarehouseCode}
                            </strong>{" "}
                            → Gerai Retail
                          </span>
                        ) : m.type === "transfer" ? (
                          <span>
                            <strong className="font-mono text-slate-800">
                              {m.fromWarehouseCode}
                            </strong>{" "}
                            →{" "}
                            <strong className="font-mono text-slate-800">
                              {m.toWarehouseCode}
                            </strong>
                          </span>
                        ) : (
                          <span>
                            Stock Opname @{" "}
                            <strong className="font-mono text-slate-800">
                              {m.toWarehouseCode}
                            </strong>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold tabular-nums">
                        {badge.sign}
                        {formatNumber(m.quantity)}{" "}
                        <span className="text-xs font-normal text-slate-400">
                          {m.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {formatCurrency(m.totalValue)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="text-xs font-semibold text-slate-700">
                          {m.performedBy}
                        </div>
                        {m.notes ? (
                          <div className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                            {m.notes}
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Catat Pergerakan */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Catat Pergerakan Stok"
        subtitle="Memperbarui saldo stok gudang secara otomatis sekaligus menyimpan catatan audit."
      >
        <form onSubmit={handleRecord} className="space-y-4">
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          ) : null}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Jenis Transaksi
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { id: "inbound", label: "Stok Masuk" },
                  { id: "outbound", label: "Stok Keluar" },
                  { id: "transfer", label: "Transfer" },
                  { id: "adjustment", label: "Opname (+/-)" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setForm({ ...form, type: opt.id })}
                  className={`rounded-xl border py-2 text-xs font-semibold transition-all ${
                    form.type === opt.id
                      ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Produk / SKU *
            </label>
            <select
              required
              value={form.productId}
              onChange={(e) => setForm({ ...form, productId: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name}
                </option>
              ))}
            </select>
          </div>

          {form.type === "outbound" || form.type === "transfer" ? (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Gudang Asal *
              </label>
              <select
                required
                value={form.fromWarehouseId}
                onChange={(e) =>
                  setForm({ ...form, fromWarehouseId: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {form.type === "inbound" ||
          form.type === "transfer" ||
          form.type === "adjustment" ? (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {form.type === "adjustment"
                  ? "Lokasi Gudang *"
                  : "Gudang Tujuan *"}
              </label>
              <select
                required
                value={form.toWarehouseId}
                onChange={(e) =>
                  setForm({ ...form, toWarehouseId: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {form.type === "adjustment"
                  ? "Selisih Penyesuaian (cth. -5 atau +12) *"
                  : "Jumlah Unit *"}
              </label>
              <input
                type="number"
                required
                min={form.type === "adjustment" ? undefined : 1}
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                No. Referensi (Otomatis jika kosong)
              </label>
              <input
                type="text"
                value={form.referenceNo}
                onChange={(e) =>
                  setForm({ ...form, referenceNo: e.target.value })
                }
                placeholder="cth. DO-2026-9001"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Catatan / Keterangan
            </label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="cth. Pengiriman mingguan ke Gerai Cabang #04"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? "Menyimpan..." : "Simpan Transaksi"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function MovementsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      }
    >
      <MovementsContent />
    </Suspense>
  );
}
