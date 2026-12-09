"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Plus,
  Download,
  Pencil,
  Trash2,
  ArrowDownLeft,
  Package,
  Filter,
} from "lucide-react";
import { formatCurrency, formatNumber } from "@/lib/format";
import { Modal } from "@/components/Modal";

interface ProductRow {
  id: number;
  sku: string;
  barcode: string;
  name: string;
  category: string;
  unit: string;
  costPrice: number;
  retailPrice: number;
  reorderPoint: number;
  supplierId: number | null;
  supplierName: string;
  aisleLocation: string;
  totalStock: number;
  stockStatus: "in_stock" | "low_stock" | "out_of_stock";
  inventoryValue: number;
  stocks: Array<{
    warehouseId: number;
    warehouseCode: string;
    warehouseName: string;
    quantity: number;
    rackCode: string;
  }>;
}

interface WarehouseOption {
  id: number;
  code: string;
  name: string;
}

interface SupplierOption {
  id: number;
  code: string;
  name: string;
}

const CATEGORIES = [
  "Elektronik",
  "Pakaian & Fashion",
  "Rumah Tangga",
  "Makanan & Minuman",
  "Perawatan Diri",
];

export default function InventoryPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [userRole, setUserRole] = useState<"admin" | "staff">("staff");
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [warehouseFilter, setWarehouseFilter] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductRow | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    sku: "",
    barcode: "",
    name: "",
    category: "Elektronik",
    unit: "pcs",
    costPrice: "100000",
    retailPrice: "199000",
    reorderPoint: "50",
    supplierId: "",
    aisleLocation: "A-01",
    initialStock: "0",
    initialWarehouseId: "",
  });

  const [moveProduct, setMoveProduct] = useState<ProductRow | null>(null);
  const [moveType, setMoveType] = useState<"inbound" | "outbound">("inbound");
  const [moveWhId, setMoveWhId] = useState("");
  const [moveQty, setMoveQty] = useState("50");
  const [moveNotes, setMoveNotes] = useState("");
  const [moveError, setMoveError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (categoryFilter !== "all") params.set("category", categoryFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (warehouseFilter) params.set("warehouseId", warehouseFilter);

      const [prodRes, meRes] = await Promise.all([
        fetch(`/api/products?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);

      if (prodRes.ok) {
        const json = await prodRes.json();
        setProducts(json.products || []);
        setWarehouses(json.warehouses || []);
        setSuppliers(json.suppliers || []);
      }
      if (meRes.ok) {
        const me = await meRes.json();
        if (me.user?.role) setUserRole(me.user.role);
      }
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, statusFilter, warehouseFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadData]);

  function openCreateModal() {
    setEditingProduct(null);
    setFormError("");
    setForm({
      sku: "",
      barcode: `8991234${Math.floor(100000 + Math.random() * 899999)}`,
      name: "",
      category: "Elektronik",
      unit: "pcs",
      costPrice: "150000",
      retailPrice: "299000",
      reorderPoint: "60",
      supplierId: suppliers[0] ? String(suppliers[0].id) : "",
      aisleLocation: "A-10",
      initialStock: "100",
      initialWarehouseId: warehouses[0] ? String(warehouses[0].id) : "",
    });
    setFormOpen(true);
  }

  function openEditModal(p: ProductRow) {
    setEditingProduct(p);
    setFormError("");
    setForm({
      sku: p.sku,
      barcode: p.barcode,
      name: p.name,
      category: p.category,
      unit: p.unit,
      costPrice: String(p.costPrice),
      retailPrice: String(p.retailPrice),
      reorderPoint: String(p.reorderPoint),
      supplierId: p.supplierId ? String(p.supplierId) : "",
      aisleLocation: p.aisleLocation,
      initialStock: "0",
      initialWarehouseId: "",
    });
    setFormOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const payload = {
        sku: form.sku,
        barcode: form.barcode,
        name: form.name,
        category: form.category,
        unit: form.unit,
        costPrice: Number(form.costPrice),
        retailPrice: Number(form.retailPrice),
        reorderPoint: Number(form.reorderPoint),
        supplierId: form.supplierId ? Number(form.supplierId) : null,
        aisleLocation: form.aisleLocation,
        ...(!editingProduct && Number(form.initialStock) > 0
          ? {
              initialStock: Number(form.initialStock),
              initialWarehouseId: Number(form.initialWarehouseId),
            }
          : {}),
      };

      const url = editingProduct
        ? `/api/products/${editingProduct.id}`
        : "/api/products";
      const method = editingProduct ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Gagal menyimpan SKU");
        return;
      }
      setFormOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(p: ProductRow) {
    if (
      !confirm(
        `Hapus SKU ${p.sku} (${p.name})? Seluruh data stok produk ini di semua gudang juga akan terhapus.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/products/${p.id}`, { method: "DELETE" });
    if (!res.ok) {
      const j = await res.json();
      alert(j.error || "Gagal menghapus produk");
      return;
    }
    await loadData();
  }

  async function handleQuickMove(e: React.FormEvent) {
    e.preventDefault();
    if (!moveProduct) return;
    setMoveError("");
    setSaving(true);
    try {
      const res = await fetch("/api/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: moveType,
          productId: moveProduct.id,
          fromWarehouseId: moveType === "outbound" ? Number(moveWhId) : null,
          toWarehouseId: moveType === "inbound" ? Number(moveWhId) : null,
          quantity: Number(moveQty),
          notes:
            moveNotes ||
            (moveType === "inbound"
              ? "Penerimaan cepat dari katalog inventaris"
              : "Pengiriman cepat dari katalog inventaris"),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMoveError(json.error || "Gagal mencatat pergerakan");
        return;
      }
      setMoveProduct(null);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  const totalUnitsShown = products.reduce((s, p) => s + p.totalStock, 0);
  const totalValueShown = products.reduce((s, p) => s + p.inventoryValue, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Katalog Inventaris & SKU
          </h2>
          <p className="text-sm text-slate-500">
            Kelola daftar produk retail, lokasi rak, batas reorder, dan sebaran
            stok di setiap gudang.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/api/reports/export?type=inventory"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Ekspor CSV
          </a>
          {userRole === "admin" ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Tambah SKU Baru
            </button>
          ) : null}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari SKU, barcode, nama produk, atau rak..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pr-4 pl-10 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
          />
        </div>

        <div className="md:col-span-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="all">Semua Kategori</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={warehouseFilter}
            onChange={(e) => setWarehouseFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="">Semua Gudang</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.code} — {w.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="all">Semua Status</option>
            <option value="in_stock">Tersedia</option>
            <option value="low_stock">Stok Menipis</option>
            <option value="out_of_stock">Stok Habis</option>
          </select>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <Filter className="h-3.5 w-3.5" />
          <span>
            Menampilkan{" "}
            <strong className="text-slate-800">{products.length}</strong> SKU
          </span>
          <span>•</span>
          <span className="tabular-nums">
            <strong className="text-slate-800">
              {formatNumber(totalUnitsShown)}
            </strong>{" "}
            unit
          </span>
          <span>•</span>
          <span className="tabular-nums">
            Valuasi Modal:{" "}
            <strong className="text-slate-800">
              {formatCurrency(totalValueShown)}
            </strong>
          </span>
        </div>
        {userRole === "staff" ? (
          <span className="text-[11px] text-slate-400">
            Mode Staf: Anda dapat mencatat stok masuk/keluar; Admin mengelola
            master SKU.
          </span>
        ) : null}
      </div>

      {/* Tabel Inventaris */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3.5">SKU & Produk</th>
                <th className="px-4 py-3.5">Kategori / Rak</th>
                <th className="px-4 py-3.5 text-right">Stok Tersedia</th>
                <th className="px-4 py-3.5">Sebaran Gudang</th>
                <th className="px-4 py-3.5 text-right">Modal / Jual</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    Memuat katalog inventaris...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center">
                    <Package className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 font-medium text-slate-700">
                      Tidak ada SKU yang cocok
                    </p>
                    <p className="text-xs text-slate-500">
                      Coba ubah kata kunci pencarian atau filter kategori.
                    </p>
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const marginPct =
                    p.retailPrice > 0
                      ? Math.round(
                          ((p.retailPrice - p.costPrice) / p.retailPrice) * 100
                        )
                      : 0;
                  return (
                    <tr
                      key={p.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900">
                          {p.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 font-mono text-xs text-slate-500">
                          <span className="font-semibold text-indigo-700">
                            {p.sku}
                          </span>
                          <span className="text-slate-300">|</span>
                          <span>{p.barcode}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-xs font-medium text-slate-800">
                          {p.category}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-slate-400">
                          Rak {p.aisleLocation}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums">
                        <div className="font-mono text-sm font-bold text-slate-900">
                          {formatNumber(p.totalStock)}{" "}
                          <span className="text-xs font-normal text-slate-400">
                            {p.unit}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Min: {p.reorderPoint}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {p.stocks.length === 0 ? (
                            <span className="text-xs text-slate-400">
                              Belum ada stok
                            </span>
                          ) : (
                            p.stocks.map((s) => (
                              <span
                                key={s.warehouseId}
                                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                              >
                                <span className="font-semibold">
                                  {s.warehouseCode}:
                                </span>
                                <span>{formatNumber(s.quantity)}</span>
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums">
                        <div className="text-xs font-semibold text-slate-900">
                          {formatCurrency(p.costPrice)} →{" "}
                          {formatCurrency(p.retailPrice)}
                        </div>
                        <div className="text-[11px] text-emerald-600">
                          Margin {marginPct}%
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            p.stockStatus === "in_stock"
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                              : p.stockStatus === "low_stock"
                                ? "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20"
                                : "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20"
                          }`}
                        >
                          {p.stockStatus === "in_stock"
                            ? "Tersedia"
                            : p.stockStatus === "low_stock"
                              ? "Stok Menipis"
                              : "Stok Habis"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setMoveProduct(p);
                              setMoveType("inbound");
                              setMoveWhId(
                                warehouses[0] ? String(warehouses[0].id) : ""
                              );
                              setMoveQty("50");
                              setMoveNotes("");
                              setMoveError("");
                            }}
                            title="Stok Masuk / Keluar Cepat"
                            className="rounded-lg p-1.5 text-indigo-600 transition-colors hover:bg-indigo-50"
                          >
                            <ArrowDownLeft className="h-4 w-4" />
                          </button>
                          {userRole === "admin" ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(p)}
                                title="Ubah SKU"
                                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p)}
                                title="Hapus SKU"
                                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah / Ubah SKU */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={
          editingProduct
            ? `Ubah SKU ${editingProduct.sku}`
            : "Tambah SKU Retail Baru"
        }
        subtitle="Atur harga modal/jual, batas reorder, dan penempatan rak gudang."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          {formError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {formError}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Kode SKU *
              </label>
              <input
                required
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="ELC-1099"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm uppercase outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Barcode (EAN/UPC) *
              </label>
              <input
                required
                value={form.barcode}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nama Produk *
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="cth. Lampu Meja LED Pintar Pro"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Kategori *
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Satuan
              </label>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                <option value="pcs">pcs</option>
                <option value="box">box</option>
                <option value="pack">pack</option>
                <option value="karton">karton</option>
                <option value="pasang">pasang</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Lokasi Rak Default
              </label>
              <input
                required
                value={form.aisleLocation}
                onChange={(e) =>
                  setForm({ ...form, aisleLocation: e.target.value })
                }
                placeholder="A-04"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm uppercase outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Harga Modal (Rp) *
              </label>
              <input
                type="number"
                step="500"
                min="0"
                required
                value={form.costPrice}
                onChange={(e) =>
                  setForm({ ...form, costPrice: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Harga Jual Retail (Rp) *
              </label>
              <input
                type="number"
                step="500"
                min="0"
                required
                value={form.retailPrice}
                onChange={(e) =>
                  setForm({ ...form, retailPrice: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Batas Reorder *
              </label>
              <input
                type="number"
                min="0"
                required
                value={form.reorderPoint}
                onChange={(e) =>
                  setForm({ ...form, reorderPoint: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Supplier Utama
            </label>
            <select
              value={form.supplierId}
              onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">Belum ditetapkan</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          {!editingProduct ? (
            <div className="grid gap-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-indigo-900">
                  Stok Awal (Opsional)
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.initialStock}
                  onChange={(e) =>
                    setForm({ ...form, initialStock: e.target.value })
                  }
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3.5 py-2 font-mono text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-indigo-900">
                  Gudang Penyimpanan Awal
                </label>
                <select
                  value={form.initialWarehouseId}
                  onChange={(e) =>
                    setForm({ ...form, initialWarehouseId: e.target.value })
                  }
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} — {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : null}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving
                ? "Menyimpan..."
                : editingProduct
                  ? "Simpan Perubahan"
                  : "Buat SKU"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Aksi Stok Cepat */}
      <Modal
        open={Boolean(moveProduct)}
        onClose={() => setMoveProduct(null)}
        title="Aksi Stok Cepat"
        subtitle={
          moveProduct ? `${moveProduct.sku} — ${moveProduct.name}` : undefined
        }
      >
        <form onSubmit={handleQuickMove} className="space-y-4">
          {moveError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {moveError}
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMoveType("inbound")}
              className={`rounded-xl border py-2.5 text-sm font-semibold transition-all ${
                moveType === "inbound"
                  ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              + Stok Masuk (Inbound)
            </button>
            <button
              type="button"
              onClick={() => setMoveType("outbound")}
              className={`rounded-xl border py-2.5 text-sm font-semibold transition-all ${
                moveType === "outbound"
                  ? "border-rose-500 bg-rose-50 text-rose-800"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              - Stok Keluar (Outbound)
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Gudang
            </label>
            <select
              required
              value={moveWhId}
              onChange={(e) => setMoveWhId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.code} — {w.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Jumlah ({moveProduct?.unit})
            </label>
            <input
              type="number"
              min={1}
              required
              value={moveQty}
              onChange={(e) => setMoveQty(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Catatan / Referensi
            </label>
            <input
              type="text"
              value={moveNotes}
              onChange={(e) => setMoveNotes(e.target.value)}
              placeholder="cth. Pengiriman pesanan Toko Cabang #12"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setMoveProduct(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
                moveType === "inbound"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-rose-600 hover:bg-rose-700"
              }`}
            >
              {saving
                ? "Memproses..."
                : moveType === "inbound"
                  ? "Konfirmasi Stok Masuk"
                  : "Konfirmasi Stok Keluar"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
