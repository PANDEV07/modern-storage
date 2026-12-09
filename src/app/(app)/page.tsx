"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Package,
  DollarSign,
  AlertTriangle,
  Warehouse,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  SlidersHorizontal,
  RefreshCw,
  Plus,
  ChevronRight,
  Clock,
} from "lucide-react";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDateTime,
  formatNumber,
} from "@/lib/format";
import { Modal } from "@/components/Modal";

interface DashboardData {
  kpis: {
    totalUnits: number;
    totalCostValuation: number;
    totalRetailValuation: number;
    totalSkus: number;
    activeWarehouses: number;
    totalWarehouses: number;
    overallUtilizationPct: number;
    lowStockCount: number;
    outOfStockCount: number;
    pendingPoCount: number;
    pendingPoUnits: number;
  };
  warehouseUtilization: Array<{
    id: number;
    code: string;
    name: string;
    location: string;
    status: "active" | "maintenance";
    capacity: number;
    occupied: number;
    utilizationPct: number;
    activeSkus: number;
  }>;
  movementSeries: Array<{
    date: string;
    label: string;
    inbound: number;
    outbound: number;
  }>;
  categoryBreakdown: Array<{
    category: string;
    units: number;
    valuation: number;
    skus: number;
  }>;
  lowStockAlerts: Array<{
    id: number;
    sku: string;
    name: string;
    category: string;
    currentStock: number;
    reorderPoint: number;
    supplierName: string;
    status: "out_of_stock" | "low_stock";
  }>;
  recentMovements: Array<{
    id: number;
    referenceNo: string;
    type: "inbound" | "outbound" | "transfer" | "adjustment";
    sku: string;
    productName: string;
    fromWarehouse: string | null;
    toWarehouse: string | null;
    quantity: number;
    performedBy: string;
    createdAt: string;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Quick Restock modal state
  const [restockItem, setRestockItem] = useState<
    DashboardData["lowStockAlerts"][number] | null
  >(null);
  const [restockWarehouseId, setRestockWarehouseId] = useState<string>("");
  const [restockQty, setRestockQty] = useState<string>("100");
  const [restockNotes, setRestockNotes] = useState<string>(
    "Quick replenishment from dashboard alert"
  );
  const [submitting, setSubmitting] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load dashboard");
      const json: DashboardData = await res.json();
      setData(json);
      if (json.warehouseUtilization.length > 0 && !restockWarehouseId) {
        setRestockWarehouseId(String(json.warehouseUtilization[0].id));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error loading dashboard");
    } finally {
      setLoading(false);
    }
  }, [restockWarehouseId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleQuickRestock(e: React.FormEvent) {
    e.preventDefault();
    if (!restockItem) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "inbound",
          productId: restockItem.id,
          toWarehouseId: Number(restockWarehouseId),
          quantity: Number(restockQty),
          notes: restockNotes,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "Failed to record restock");
        return;
      }
      setRestockItem(null);
      await loadDashboard();
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-2" />
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800">
        <p className="font-semibold">Unable to load dashboard</p>
        <p className="mt-1 text-sm">{error}</p>
        <button
          type="button"
          onClick={loadDashboard}
          className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
        >
          Retry
        </button>
      </div>
    );
  }

  const maxChartVal = Math.max(
    50,
    ...data.movementSeries.flatMap((d) => [d.inbound, d.outbound])
  );

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Warehouse Operations Overview
          </h2>
          <p className="text-sm text-slate-500">
            Real-time retail inventory valuation, occupancy, and replenishment
            alerts.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            href="/inventory"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
          >
            Browse SKUs
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Total Stock Units
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Package className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatNumber(data.kpis.totalUnits)}
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-700">
              {data.kpis.totalSkus} SKUs
            </span>
            <span>•</span>
            <span>{data.kpis.overallUtilizationPct}% network capacity</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Inventory Valuation
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatCompactCurrency(data.kpis.totalCostValuation)}
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
            <span>Retail value:</span>
            <span className="font-semibold text-emerald-700 tabular-nums">
              {formatCompactCurrency(data.kpis.totalRetailValuation)}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Stockout Alerts
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {data.kpis.lowStockCount + data.kpis.outOfStockCount}
            </span>
            <span className="text-xs font-medium text-slate-500">
              SKUs need attention
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-xs">
            <span className="font-semibold text-rose-600">
              {data.kpis.outOfStockCount} out of stock
            </span>
            <span className="text-slate-300">•</span>
            <span className="font-medium text-amber-600">
              {data.kpis.lowStockCount} low stock
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Active Warehouses
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Warehouse className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {data.kpis.activeWarehouses} / {data.kpis.totalWarehouses}
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5 text-indigo-500" />
            <span>
              {data.kpis.pendingPoCount} open POs (
              {formatNumber(data.kpis.pendingPoUnits)} units)
            </span>
          </div>
        </div>
      </div>

      {/* Middle Analytics Row: Movement Trend Chart + Warehouse Utilization */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* 10-Day Inbound vs Outbound Flow */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                10-Day Stock Flow
              </h3>
              <p className="text-xs text-slate-500">
                Daily inbound receiving vs outbound retail dispatch volume
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                Inbound
              </span>
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-xs bg-indigo-500" />
                Outbound
              </span>
            </div>
          </div>

          <div className="mt-6 flex h-56 items-end justify-between gap-2 border-b border-slate-100 pb-2">
            {data.movementSeries.map((day) => {
              const inHeight = Math.max(
                day.inbound > 0 ? 8 : 2,
                Math.round((day.inbound / maxChartVal) * 100)
              );
              const outHeight = Math.max(
                day.outbound > 0 ? 8 : 2,
                Math.round((day.outbound / maxChartVal) * 100)
              );
              return (
                <div
                  key={day.date}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end gap-2"
                >
                  {/* Hover Tooltip */}
                  <div className="pointer-events-none absolute -top-2 z-10 hidden -translate-y-full rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] whitespace-nowrap text-white shadow-lg group-hover:block">
                    <div className="font-semibold">{day.label}</div>
                    <div className="text-emerald-300">
                      In: {formatNumber(day.inbound)}
                    </div>
                    <div className="text-indigo-300">
                      Out: {formatNumber(day.outbound)}
                    </div>
                  </div>
                  <div className="flex h-full w-full items-end justify-center gap-1 px-0.5">
                    <div
                      style={{ height: `${inHeight}%` }}
                      className="w-full max-w-4 rounded-t-md bg-emerald-500/90 transition-all group-hover:bg-emerald-500"
                    />
                    <div
                      style={{ height: `${outHeight}%` }}
                      className="w-full max-w-4 rounded-t-md bg-indigo-500/90 transition-all group-hover:bg-indigo-500"
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between gap-2">
            {data.movementSeries.map((day) => (
              <div
                key={day.date}
                className="flex-1 truncate text-center text-[11px] font-medium text-slate-400"
              >
                {day.label}
              </div>
            ))}
          </div>
        </div>

        {/* Warehouse Capacity Utilization */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Warehouse Occupancy
              </h3>
              <p className="text-xs text-slate-500">
                Unit utilization across locations
              </p>
            </div>
            <Link
              href="/warehouses"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Manage
            </Link>
          </div>

          <div className="mt-5 space-y-4">
            {data.warehouseUtilization.map((wh) => {
              const barColor =
                wh.utilizationPct >= 85
                  ? "bg-rose-500"
                  : wh.utilizationPct >= 65
                    ? "bg-amber-500"
                    : "bg-indigo-600";

              return (
                <div key={wh.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 truncate">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {wh.code}
                      </span>
                      <span className="truncate font-medium text-slate-800">
                        {wh.name}
                      </span>
                    </div>
                    <span className="shrink-0 font-semibold text-slate-700 tabular-nums">
                      {wh.utilizationPct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: `${wh.utilizationPct}%` }}
                      className={`h-full rounded-full transition-all ${barColor}`}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                    <span>
                      {formatNumber(wh.occupied)} / {formatNumber(wh.capacity)}{" "}
                      units
                    </span>
                    <span>
                      {wh.activeSkus} SKUs •{" "}
                      <span
                        className={
                          wh.status === "active"
                            ? "text-emerald-600"
                            : "text-amber-600"
                        }
                      >
                        {wh.status}
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Operational Row: Low Stock Alert Queue + Recent Movements */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Low Stock Alert Queue */}
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Replenishment Alert Queue
              </h3>
              <p className="text-xs text-slate-500">
                SKUs currently below safety reorder threshold
              </p>
            </div>
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
              {data.lowStockAlerts.length} alerts
            </span>
          </div>

          {data.lowStockAlerts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              All SKUs are above their safety reorder threshold.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.lowStockAlerts.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-slate-50/70"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-700">
                        {item.sku}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          item.status === "out_of_stock"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {item.status === "out_of_stock"
                          ? "Out of Stock"
                          : "Low Stock"}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-sm font-medium text-slate-900">
                      {item.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      On hand:{" "}
                      <span className="font-semibold text-slate-800">
                        {item.currentStock}
                      </span>{" "}
                      / Reorder at {item.reorderPoint} • {item.supplierName}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRestockItem(item);
                      setRestockQty(
                        String(
                          Math.max(50, item.reorderPoint * 2 - item.currentStock)
                        )
                      );
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Quick Restock
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Stock Movements */}
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Recent Stock Movements
              </h3>
              <p className="text-xs text-slate-500">
                Latest inbound, outbound, and transfer events
              </p>
            </div>
            <Link
              href="/movements"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View Ledger
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {data.recentMovements.map((m) => {
              const iconMap = {
                inbound: {
                  icon: ArrowDownLeft,
                  cls: "bg-emerald-50 text-emerald-600",
                  sign: "+",
                  qtyCls: "text-emerald-700",
                },
                outbound: {
                  icon: ArrowUpRight,
                  cls: "bg-rose-50 text-rose-600",
                  sign: "-",
                  qtyCls: "text-rose-700",
                },
                transfer: {
                  icon: ArrowLeftRight,
                  cls: "bg-sky-50 text-sky-600",
                  sign: "",
                  qtyCls: "text-sky-700",
                },
                adjustment: {
                  icon: SlidersHorizontal,
                  cls: "bg-amber-50 text-amber-600",
                  sign: m.quantity > 0 ? "+" : "",
                  qtyCls: "text-amber-700",
                },
              }[m.type];

              const Icon = iconMap.icon;

              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 px-6 py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconMap.cls}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-700">
                          {m.referenceNo}
                        </span>
                        <span className="truncate text-sm font-medium text-slate-900">
                          {m.productName}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-xs text-slate-500">
                        {m.sku} • {m.performedBy} •{" "}
                        {formatDateTime(m.createdAt)}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`shrink-0 font-mono text-sm font-bold tabular-nums ${iconMap.qtyCls}`}
                  >
                    {iconMap.sign}
                    {formatNumber(m.quantity)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Category Valuation Strip */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Inventory Value by Retail Category
            </h3>
            <p className="text-xs text-slate-500">
              Cost-basis stock valuation across product lines
            </p>
          </div>
          <Link
            href="/reports"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Full Reports
          </Link>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {data.categoryBreakdown.map((cat) => (
            <div
              key={cat.category}
              className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
            >
              <div className="text-xs font-semibold text-slate-500">
                {cat.category}
              </div>
              <div className="mt-1.5 text-lg font-bold text-slate-900 tabular-nums">
                {formatCurrency(cat.valuation)}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {formatNumber(cat.units)} units • {cat.skus} SKUs
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Restock Modal */}
      <Modal
        open={Boolean(restockItem)}
        onClose={() => setRestockItem(null)}
        title="Quick Inbound Restock"
        subtitle={
          restockItem ? `${restockItem.sku} — ${restockItem.name}` : undefined
        }
      >
        <form onSubmit={handleQuickRestock} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Destination Warehouse
            </label>
            <select
              required
              value={restockWarehouseId}
              onChange={(e) => setRestockWarehouseId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
            >
              {data.warehouseUtilization.map((wh) => (
                <option key={wh.id} value={wh.id}>
                  {wh.code} — {wh.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Inbound Quantity
            </label>
            <input
              type="number"
              min={1}
              required
              value={restockQty}
              onChange={(e) => setRestockQty(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Notes
            </label>
            <input
              type="text"
              value={restockNotes}
              onChange={(e) => setRestockNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setRestockItem(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? "Receiving..." : "Receive Stock"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
