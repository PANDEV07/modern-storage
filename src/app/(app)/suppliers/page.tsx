"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Truck,
  Plus,
  CheckCircle2,
  Clock,
  Mail,
  Phone,
  PackageCheck,
} from "lucide-react";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { Modal } from "@/components/Modal";

interface SupplierRow {
  id: number;
  code: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  leadTimeDays: number;
  status: string;
  skuCount: number;
  openPoCount: number;
}

interface PurchaseOrderRow {
  id: number;
  poNumber: string;
  supplierName: string;
  sku: string;
  productName: string;
  warehouseCode: string;
  warehouseName: string;
  quantity: number;
  totalCost: number;
  status: "pending" | "in_transit" | "received" | "cancelled";
  expectedDate: string;
  createdBy: string;
  createdAt: string;
}

interface ProductOpt {
  id: number;
  sku: string;
  name: string;
  costPrice: number;
  supplierId: number | null;
}

interface WarehouseOpt {
  id: number;
  code: string;
  name: string;
}

const PO_STATUS_LABELS: Record<PurchaseOrderRow["status"], string> = {
  pending: "Menunggu",
  in_transit: "Dalam Pengiriman",
  received: "Diterima",
  cancelled: "Dibatalkan",
};

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [orders, setOrders] = useState<PurchaseOrderRow[]>([]);
  const [products, setProducts] = useState<ProductOpt[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseOpt[]>([]);
  const [userRole, setUserRole] = useState<"admin" | "staff">("staff");
  const [loading, setLoading] = useState(true);

  const [poModalOpen, setPoModalOpen] = useState(false);
  const [supModalOpen, setSupModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [poForm, setPoForm] = useState({
    supplierId: "",
    warehouseId: "",
    productId: "",
    quantity: "150",
    expectedDate: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10),
  });

  const [supForm, setSupForm] = useState({
    code: "",
    name: "",
    contactPerson: "",
    email: "",
    phone: "",
    leadTimeDays: "5",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [res, meRes] = await Promise.all([
        fetch("/api/suppliers", { cache: "no-store" }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);
      if (res.ok) {
        const json = await res.json();
        setSuppliers(json.suppliers || []);
        setOrders(json.purchaseOrders || []);
        setProducts(json.products || []);
        setWarehouses(json.warehouses || []);
        setPoForm((prev) => ({
          ...prev,
          supplierId:
            prev.supplierId ||
            (json.suppliers?.[0] ? String(json.suppliers[0].id) : ""),
          warehouseId:
            prev.warehouseId ||
            (json.warehouses?.[0] ? String(json.warehouses[0].id) : ""),
          productId:
            prev.productId ||
            (json.products?.[0] ? String(json.products[0].id) : ""),
        }));
      }
      if (meRes.ok) {
        const me = await meRes.json();
        if (me.user?.role) setUserRole(me.user.role);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreatePO(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: Number(poForm.supplierId),
          warehouseId: Number(poForm.warehouseId),
          productId: Number(poForm.productId),
          quantity: Number(poForm.quantity),
          expectedDate: poForm.expectedDate,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal membuat Purchase Order");
        return;
      }
      setPoModalOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdatePoStatus(
    poId: number,
    status: "in_transit" | "received" | "cancelled"
  ) {
    if (
      status === "received" &&
      !confirm(
        "Tandai Purchase Order ini sebagai DITERIMA? Stok akan otomatis ditambahkan ke gudang tujuan."
      )
    ) {
      return;
    }
    const res = await fetch(`/api/purchase-orders/${poId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const j = await res.json();
      alert(j.error || "Gagal memperbarui status PO");
      return;
    }
    await loadData();
  }

  async function handleCreateSupplier(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...supForm,
          leadTimeDays: Number(supForm.leadTimeDays),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menambahkan supplier");
        return;
      }
      setSupModalOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  const selectedProduct = products.find(
    (p) => String(p.id) === poForm.productId
  );
  const estimatedPoCost = selectedProduct
    ? selectedProduct.costPrice * (Number(poForm.quantity) || 0)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Supplier & Purchase Order (PO)
          </h2>
          <p className="text-sm text-slate-500">
            Kelola mitra pemasok retail dan terima pesanan pembelian langsung ke
            dalam stok gudang.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {userRole === "admin" ? (
            <button
              type="button"
              onClick={() => {
                setError("");
                setSupForm({
                  code: `SUP-00${suppliers.length + 1}`,
                  name: "",
                  contactPerson: "",
                  email: "",
                  phone: "",
                  leadTimeDays: "5",
                });
                setSupModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" />
              Tambah Supplier
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setError("");
              setPoModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Buat Purchase Order
          </button>
        </div>
      </div>

      {/* Tabel PO */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Daftar Purchase Order Aktif & Selesai
            </h3>
            <p className="text-xs text-slate-500">
              Menekan tombol &ldquo;Terima Stok&rdquo; akan otomatis menambah
              stok gudang tujuan dan mencatat transaksi masuk.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            {orders.length} PO
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-6 py-3">No. PO</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">SKU & Gudang Tujuan</th>
                <th className="px-4 py-3 text-right">Jumlah / Total</th>
                <th className="px-4 py-3">Estimasi Tiba</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                    Memuat data Purchase Order...
                  </td>
                </tr>
              ) : (
                orders.map((po) => (
                  <tr key={po.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3.5">
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {po.poNumber}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        oleh {po.createdBy}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-800">
                      {po.supplierName}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900">
                        {po.productName}
                      </div>
                      <div className="font-mono text-xs text-slate-500">
                        {po.sku} →{" "}
                        <span className="font-semibold text-indigo-700">
                          {po.warehouseCode}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      <div className="font-mono font-bold text-slate-900">
                        {formatNumber(po.quantity)} unit
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatCurrency(po.totalCost)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {formatDate(po.expectedDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          po.status === "received"
                            ? "bg-emerald-50 text-emerald-700"
                            : po.status === "in_transit"
                              ? "bg-sky-50 text-sky-700"
                              : po.status === "pending"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {po.status === "received" ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {PO_STATUS_LABELS[po.status]}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      {po.status === "pending" ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdatePoStatus(po.id, "in_transit")
                            }
                            className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                          >
                            Kirim
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdatePoStatus(po.id, "received")
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <PackageCheck className="h-3.5 w-3.5" />
                            Terima
                          </button>
                        </div>
                      ) : po.status === "in_transit" ? (
                        <button
                          type="button"
                          onClick={() => handleUpdatePoStatus(po.id, "received")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          Terima Stok
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Selesai</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Direktori Supplier */}
      <div>
        <h3 className="mb-3 text-base font-bold text-slate-900">
          Daftar Supplier Terverifikasi ({suppliers.length})
        </h3>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {suppliers.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Truck className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-mono text-xs font-semibold text-slate-400">
                      {s.code}
                    </div>
                    <div className="text-sm font-bold text-slate-900">
                      {s.name}
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                  Lead {s.leadTimeDays} hari
                </span>
              </div>

              <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                <div className="font-medium text-slate-800">
                  PIC: {s.contactPerson}
                </div>
                <div className="flex items-center gap-1.5 text-slate-500">
                  <Mail className="h-3.5 w-3.5" />
                  <span>{s.email}</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-500">
                  <Phone className="h-3.5 w-3.5" />
                  <span>{s.phone}</span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="text-slate-500">
                  <strong className="text-slate-800">{s.skuCount}</strong> SKU
                  dipasok
                </span>
                <span className="font-medium text-indigo-600">
                  {s.openPoCount} PO aktif
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal Buat PO */}
      <Modal
        open={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="Buat Purchase Order"
        subtitle="Jadwalkan pemesanan stok baru dari supplier ke gudang tujuan."
      >
        <form onSubmit={handleCreatePO} className="space-y-4">
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Produk / SKU *
            </label>
            <select
              required
              value={poForm.productId}
              onChange={(e) => {
                const pid = e.target.value;
                const prod = products.find((p) => String(p.id) === pid);
                setPoForm({
                  ...poForm,
                  productId: pid,
                  supplierId: prod?.supplierId
                    ? String(prod.supplierId)
                    : poForm.supplierId,
                });
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name} ({formatCurrency(p.costPrice)}/unit)
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Supplier *
              </label>
              <select
                required
                value={poForm.supplierId}
                onChange={(e) =>
                  setPoForm({ ...poForm, supplierId: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Gudang Tujuan *
              </label>
              <select
                required
                value={poForm.warehouseId}
                onChange={(e) =>
                  setPoForm({ ...poForm, warehouseId: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Jumlah Pesanan *
              </label>
              <input
                type="number"
                min={1}
                required
                value={poForm.quantity}
                onChange={(e) =>
                  setPoForm({ ...poForm, quantity: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Estimasi Tiba *
              </label>
              <input
                type="date"
                required
                value={poForm.expectedDate}
                onChange={(e) =>
                  setPoForm({ ...poForm, expectedDate: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
            <span className="text-slate-600">Estimasi Total PO</span>
            <span className="font-mono text-base font-bold text-slate-900">
              {formatCurrency(estimatedPoCost)}
            </span>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setPoModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? "Membuat..." : "Buat PO"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Tambah Supplier */}
      <Modal
        open={supModalOpen}
        onClose={() => setSupModalOpen(false)}
        title="Tambah Supplier Retail"
        subtitle="Daftarkan pemasok barang baru beserta estimasi waktu pengiriman."
      >
        <form onSubmit={handleCreateSupplier} className="space-y-4">
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Kode Supplier *
              </label>
              <input
                required
                value={supForm.code}
                onChange={(e) =>
                  setSupForm({ ...supForm, code: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm uppercase outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Lead Time (Hari) *
              </label>
              <input
                type="number"
                min={1}
                required
                value={supForm.leadTimeDays}
                onChange={(e) =>
                  setSupForm({ ...supForm, leadTimeDays: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nama Perusahaan *
            </label>
            <input
              required
              value={supForm.name}
              onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nama PIC / Kontak *
            </label>
            <input
              required
              value={supForm.contactPerson}
              onChange={(e) =>
                setSupForm({ ...supForm, contactPerson: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Email *
              </label>
              <input
                type="email"
                required
                value={supForm.email}
                onChange={(e) =>
                  setSupForm({ ...supForm, email: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                No. Telepon *
              </label>
              <input
                required
                value={supForm.phone}
                onChange={(e) =>
                  setSupForm({ ...supForm, phone: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setSupModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan Supplier"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
