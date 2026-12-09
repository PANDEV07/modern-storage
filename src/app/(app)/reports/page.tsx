"use client";

import { useEffect, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  TrendingUp,
  AlertCircle,
  Warehouse,
} from "lucide-react";
import { formatCompactCurrency, formatCurrency, formatNumber } from "@/lib/format";

interface ReportDashboard {
  kpis: {
    totalUnits: number;
    totalCostValuation: number;
    totalRetailValuation: number;
    totalSkus: number;
    overallUtilizationPct: number;
  };
  categoryBreakdown: Array<{
    category: string;
    units: number;
    valuation: number;
    skus: number;
  }>;
  warehouseUtilization: Array<{
    id: number;
    code: string;
    name: string;
    capacity: number;
    occupied: number;
    utilizationPct: number;
    activeSkus: number;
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
}

export default function ReportsPage() {
  const [data, setData] = useState<ReportDashboard | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => setData(json))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  const maxCatVal = Math.max(
    1,
    ...data.categoryBreakdown.map((c) => c.valuation)
  );
  const potentialGrossProfit =
    data.kpis.totalRetailValuation - data.kpis.totalCostValuation;
  const avgMarginPct =
    data.kpis.totalRetailValuation > 0
      ? Math.round(
          (potentialGrossProfit / data.kpis.totalRetailValuation) * 100
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Analitik Inventaris & Ekspor CSV
          </h2>
          <p className="text-sm text-slate-500">
            Valuasi keuangan, distribusi aset per kategori, dan ekspor laporan
            audit untuk tim keuangan dan operasional.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <a
            href="/api/reports/export?type=inventory"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <Download className="h-4 w-4" />
            Unduh Valuasi Stok (CSV)
          </a>
          <a
            href="/api/reports/export?type=movements"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Unduh Riwayat Stok (CSV)
          </a>
        </div>
      </div>

      {/* Ringkasan Keuangan */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Total Nilai Aset (Modal)
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatCompactCurrency(data.kpis.totalCostValuation)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {formatCurrency(data.kpis.totalCostValuation)} •{" "}
            {formatNumber(data.kpis.totalUnits)} unit
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Proyeksi Nilai Jual Retail
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">
            {formatCompactCurrency(data.kpis.totalRetailValuation)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Potensi pendapatan penjualan penuh
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Estimasi Margin Kotor
            </span>
            <TrendingUp className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-indigo-700 tabular-nums">
            {formatCompactCurrency(potentialGrossProfit)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Rata-rata margin retail: <strong>{avgMarginPct}%</strong>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Valuasi per Kategori */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <h3 className="text-base font-bold text-slate-900">
            Valuasi per Kategori Produk
          </h3>
          <p className="text-xs text-slate-500">
            Alokasi nilai modal stok pada masing-masing departemen retail
          </p>
          <div className="mt-5 space-y-4">
            {data.categoryBreakdown.map((cat) => {
              const pct = Math.round((cat.valuation / maxCatVal) * 100);
              const share =
                data.kpis.totalCostValuation > 0
                  ? Math.round(
                      (cat.valuation / data.kpis.totalCostValuation) * 100
                    )
                  : 0;
              return (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {cat.category}
                    </span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      {formatCompactCurrency(cat.valuation)} ({share}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full rounded-full bg-indigo-600"
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>{cat.skus} SKU aktif</span>
                    <span>{formatNumber(cat.units)} unit tersedia</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Laporan Kapasitas Gudang */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <div className="flex items-center gap-2">
            <Warehouse className="h-4 w-4 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">
              Laporan Kapasitas Fasilitas
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Perbandingan kapasitas terpakai dan ruang kosong tiap gudang
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-slate-500 uppercase">
                <tr>
                  <th className="py-2.5">Gudang</th>
                  <th className="py-2.5 text-right">Terisi</th>
                  <th className="py-2.5 text-right">Sisa Ruang</th>
                  <th className="py-2.5 text-right">Beban</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.warehouseUtilization.map((w) => (
                  <tr key={w.id}>
                    <td className="py-3">
                      <div className="font-semibold text-slate-900">
                        {w.name}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {w.code}
                      </div>
                    </td>
                    <td className="py-3 text-right font-mono font-semibold text-slate-800 tabular-nums">
                      {formatNumber(w.occupied)}
                    </td>
                    <td className="py-3 text-right font-mono text-emerald-700 tabular-nums">
                      {formatNumber(Math.max(0, w.capacity - w.occupied))}
                    </td>
                    <td className="py-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {w.utilizationPct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Rekomendasi Restok Otomatis */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Rekomendasi Reorder Otomatis
              </h3>
              <p className="text-xs text-slate-500">
                Saran jumlah pemesanan ulang untuk memulihkan stok hingga 2x
                batas aman
              </p>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-6 py-3">SKU</th>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3 text-right">Stok Saat Ini</th>
                <th className="px-4 py-3 text-right">Batas Reorder</th>
                <th className="px-6 py-3 text-right">Saran Pesan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.lowStockAlerts.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-slate-500"
                  >
                    Seluruh stok SKU berada pada level aman.
                  </td>
                </tr>
              ) : (
                data.lowStockAlerts.map((item) => {
                  const suggested = Math.max(
                    50,
                    item.reorderPoint * 2 - item.currentStock
                  );
                  return (
                    <tr key={item.id}>
                      <td className="px-6 py-3 font-mono text-xs font-semibold text-indigo-700">
                        {item.sku}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {item.name}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {item.supplierName}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-rose-600 tabular-nums">
                        {formatNumber(item.currentStock)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                        {formatNumber(item.reorderPoint)}
                      </td>
                      <td className="px-6 py-3 text-right font-mono font-bold text-indigo-700 tabular-nums">
                        +{formatNumber(suggested)} unit
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
