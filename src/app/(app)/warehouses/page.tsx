"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Warehouse,
  MapPin,
  User,
  Plus,
  Layers,
  Pencil,
  Trash2,
  Package,
} from "lucide-react";
import { formatCurrency, formatNumber } from "@/lib/format";
import { Modal } from "@/components/Modal";

interface WarehouseDetail {
  id: number;
  code: string;
  name: string;
  location: string;
  manager: string;
  capacity: number;
  zones: number;
  status: "active" | "maintenance";
  occupiedUnits: number;
  activeSkus: number;
  totalValue: number;
  utilizationPct: number;
  items: Array<{
    productId: number;
    sku: string;
    name: string;
    category: string;
    unit: string;
    quantity: number;
    rackCode: string;
    value: number;
  }>;
}

export default function WarehousesPage() {
  const [warehouses, setWarehouses] = useState<WarehouseDetail[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [userRole, setUserRole] = useState<"admin" | "staff">("staff");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WarehouseDetail | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    code: "",
    name: "",
    location: "",
    manager: "",
    capacity: "8000",
    zones: "6",
    status: "active" as "active" | "maintenance",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [whRes, meRes] = await Promise.all([
        fetch("/api/warehouses", { cache: "no-store" }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);
      if (whRes.ok) {
        const json = await whRes.json();
        const list: WarehouseDetail[] = json.warehouses || [];
        setWarehouses(list);
        if (list.length > 0 && !selectedId) {
          setSelectedId(list[0].id);
        }
      }
      if (meRes.ok) {
        const me = await meRes.json();
        if (me.user?.role) setUserRole(me.user.role);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    setError("");
    setForm({
      code: `WH-NEW-0${warehouses.length + 1}`,
      name: "",
      location: "",
      manager: "",
      capacity: "8000",
      zones: "6",
      status: "active",
    });
    setModalOpen(true);
  }

  function openEdit(w: WarehouseDetail) {
    setEditing(w);
    setError("");
    setForm({
      code: w.code,
      name: w.name,
      location: w.location,
      manager: w.manager,
      capacity: String(w.capacity),
      zones: String(w.zones),
      status: w.status,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const url = editing ? `/api/warehouses/${editing.id}` : "/api/warehouses";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          capacity: Number(form.capacity),
          zones: Number(form.zones),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save warehouse");
        return;
      }
      setModalOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(w: WarehouseDetail) {
    if (
      !confirm(
        `Delete warehouse ${w.code} (${w.name})? All stock allocations inside it will be removed.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/warehouses/${w.id}`, { method: "DELETE" });
    if (!res.ok) {
      const j = await res.json();
      alert(j.error || "Delete failed");
      return;
    }
    setSelectedId(null);
    await loadData();
  }

  const selectedWarehouse =
    warehouses.find((w) => w.id === selectedId) || warehouses[0] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Warehouses & Storage Facilities
          </h2>
          <p className="text-sm text-slate-500">
            Monitor distribution centers, zone counts, capacity limits, and
            bin-level stock manifests.
          </p>
        </div>
        {userRole === "admin" ? (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Warehouse
          </button>
        ) : null}
      </div>

      {loading && warehouses.length === 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {warehouses.map((w) => {
            const isSelected = selectedWarehouse?.id === w.id;
            const barColor =
              w.utilizationPct >= 85
                ? "bg-rose-500"
                : w.utilizationPct >= 65
                  ? "bg-amber-500"
                  : "bg-indigo-600";

            return (
              <div
                key={w.id}
                onClick={() => setSelectedId(w.id)}
                className={`cursor-pointer rounded-2xl border p-5 transition-all ${
                  isSelected
                    ? "border-indigo-500 bg-white shadow-md ring-2 ring-indigo-500/15"
                    : "border-slate-200/80 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-slate-700">
                    {w.code}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      w.status === "active"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {w.status}
                  </span>
                </div>

                <h3 className="mt-3 text-base font-bold text-slate-900">
                  {w.name}
                </h3>
                <div className="mt-1.5 space-y-1 text-xs text-slate-500">
                  <div className="flex items-center gap-1.5 truncate">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{w.location}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>Mgr: {w.manager}</span>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-slate-500">Capacity</span>
                    <span className="font-semibold text-slate-800">
                      {w.utilizationPct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: `${w.utilizationPct}%` }}
                      className={`h-full rounded-full ${barColor}`}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
                    <span>
                      {formatNumber(w.occupiedUnits)} / {formatNumber(w.capacity)}
                    </span>
                    <span>{w.zones} zones</span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div>
                    <div className="text-[11px] text-slate-400">Stock Value</div>
                    <div className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatCurrency(w.totalValue)}
                    </div>
                  </div>
                  {userRole === "admin" ? (
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openEdit(w)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        title="Edit warehouse"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(w)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete warehouse"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Warehouse Stock Manifest */}
      {selectedWarehouse ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Warehouse className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedWarehouse.code} — {selectedWarehouse.name} Stock
                  Manifest
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedWarehouse.activeSkus} active SKUs stored across{" "}
                  {selectedWarehouse.zones} zones •{" "}
                  {formatNumber(selectedWarehouse.occupiedUnits)} total units
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
              <Layers className="h-3.5 w-3.5 text-indigo-500" />
              Valuation: {formatCurrency(selectedWarehouse.totalValue)}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3">SKU</th>
                  <th className="px-4 py-3">Product Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Rack / Bin</th>
                  <th className="px-4 py-3 text-right">Quantity</th>
                  <th className="px-6 py-3 text-right">Cost Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedWarehouse.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-10 text-center text-slate-400"
                    >
                      <Package className="mx-auto h-7 w-7 text-slate-300" />
                      <p className="mt-2 text-sm">
                        No inventory currently stored in this facility.
                      </p>
                    </td>
                  </tr>
                ) : (
                  selectedWarehouse.items.map((item) => (
                    <tr
                      key={item.productId}
                      className="transition-colors hover:bg-slate-50/60"
                    >
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold text-indigo-700">
                        {item.sku}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-900">
                        {item.name}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {item.category}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                          {item.rackCode}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatNumber(item.quantity)}{" "}
                        <span className="text-xs font-normal text-slate-400">
                          {item.unit}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono text-sm text-slate-700 tabular-nums">
                        {formatCurrency(item.value)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Create / Edit Warehouse Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.code}` : "Add New Warehouse"}
        subtitle="Configure facility capacity, storage zones, and operational status."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Warehouse Code *
              </label>
              <input
                required
                disabled={Boolean(editing)}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm uppercase outline-none focus:border-indigo-500 disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as "active" | "maintenance",
                  })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                <option value="active">Active</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Facility Name *
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. West Coast Retail Hub"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Address / Location *
            </label>
            <input
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Industrial Park, Building 12"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Site Manager *
              </label>
              <input
                required
                value={form.manager}
                onChange={(e) => setForm({ ...form, manager: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Unit Capacity *
              </label>
              <input
                type="number"
                min={100}
                required
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Zones *
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.zones}
                onChange={(e) => setForm({ ...form, zones: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : editing ? "Save Changes" : "Add Warehouse"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
