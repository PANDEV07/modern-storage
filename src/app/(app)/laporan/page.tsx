"use client";

import { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import {
  formatDateTimeID,
  formatNumber,
  formatRupiah,
  todayJakartaInput,
  type StockStatus,
} from "@/lib/format";
import type { MovementType } from "@/db/schema";

interface LaporanData {
  warehouses: Array<{ id: number; code: string; name: string }>;
  summary: {
    totalMutasi: number;
    totalMasuk: number;
    totalKeluar: number;
    totalPenyesuaian: number;
    totalNilaiBeli: number;
    totalNilaiJual: number;
    jumlahSlowMoving: number;
  };
  mutasi: Array<{
    id: number;
    createdAt: string;
    referenceNo: string;
    type: MovementType;
    sku: string;
    productName: string;
    unitSymbol: string;
    warehouseName: string;
    qty: number;
    reason: string;
    notes: string;
    createdByName: string;
  }>;
  persediaan: Array<{
    id: number;
    sku: string;
    name: string;
    categoryName: string;
    unitSymbol: string;
    qty: number;
    minStock: number;
    status: StockStatus;
    buyPrice: number;
    sellPrice: number;
    nilaiBeli: number;
    nilaiJual: number;
  }>;
  slowMoving: Array<{
    id: number;
    sku: string;
    name: string;
    categoryName: string;
    unitSymbol: string;
    qty: number;
    keluar30Hari: number;
    terakhirKeluar: string | null;
    nilaiBeli: number;
  }>;
}

function defaultStartDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 60);
  return d.toISOString().slice(0, 10);
}

export default function LaporanPage() {
  const [tab, setTab] = useState<"mutasi" | "persediaan" | "slow-moving">(
    "mutasi"
  );
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(todayJakartaInput);
  const [warehouseId, setWarehouseId] = useState("all");
  const [data, setData] = useState<LaporanData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        startDate,
        endDate,
        warehouseId,
        tab,
      });
      const res = await fetch(`/api/laporan?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json: LaporanData = await res.json();
      setData(json);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, warehouseId, tab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const csvHref = `/api/laporan?format=csv&tab=${tab}&startDate=${startDate}&endDate=${endDate}&warehouseId=${warehouseId}`;
  const xlsxHref = `/api/laporan?format=xlsx&tab=${tab}&startDate=${startDate}&endDate=${endDate}&warehouseId=${warehouseId}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[#D9D9D2] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1D2430]">Laporan</h1>
          <p className="mt-1 text-sm text-[#4A5568]">
            Mutasi stok per periode, rekap nilai persediaan, dan identifikasi
            barang slow-moving.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={xlsxHref} className="btn-primary">
            <Download className="h-4 w-4" strokeWidth={1.75} />
            Ekspor Excel (.xlsx)
          </a>
          <a href={csvHref} className="btn-secondary">
            <Download className="h-4 w-4" strokeWidth={1.75} />
            Ekspor CSV
          </a>
        </div>
      </div>

      {/* Filter Periode & Gudang */}
      <div className="card-panel grid gap-4 p-4 md:grid-cols-12">
        <div className="md:col-span-3">
          <label
            htmlFor="lap-dari"
            className="mb-1 block text-xs font-semibold text-[#1D2430]"
          >
            Dari Tanggal
          </label>
          <input
            id="lap-dari"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="input-field"
          />
        </div>
        <div className="md:col-span-3">
          <label
            htmlFor="lap-sampai"
            className="mb-1 block text-xs font-semibold text-[#1D2430]"
          >
            Sampai Tanggal
          </label>
          <input
            id="lap-sampai"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="input-field"
          />
        </div>
        <div className="md:col-span-6">
          <label
            htmlFor="lap-gudang"
            className="mb-1 block text-xs font-semibold text-[#1D2430]"
          >
            Gudang
          </label>
          <select
            id="lap-gudang"
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            className="input-field"
          >
            <option value="all">Semua Gudang</option>
            {(data?.warehouses || []).map((w) => (
              <option key={w.id} value={w.id}>
                {w.code} — {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Ringkasan Angka */}
      {data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card-panel p-4">
            <div className="text-xs font-semibold text-[#4A5568] uppercase">
              Total Mutasi (Periode)
            </div>
            <div className="mt-1.5 text-xl font-bold tabular-nums">
              {formatNumber(data.summary.totalMutasi)} transaksi
            </div>
            <div className="mt-1 text-xs text-[#4A5568] tabular-nums">
              Masuk: +{formatNumber(data.summary.totalMasuk)} | Keluar: -
              {formatNumber(data.summary.totalKeluar)}
            </div>
          </div>
          <div className="card-panel p-4">
            <div className="text-xs font-semibold text-[#4A5568] uppercase">
              Nilai Persediaan (Beli)
            </div>
            <div className="mt-1.5 text-xl font-bold tabular-nums">
              {formatRupiah(data.summary.totalNilaiBeli)}
            </div>
            <div className="mt-1 text-xs text-[#4A5568]">
              Nilai modal stok saat ini
            </div>
          </div>
          <div className="card-panel p-4">
            <div className="text-xs font-semibold text-[#4A5568] uppercase">
              Nilai Persediaan (Jual)
            </div>
            <div className="mt-1.5 text-xl font-bold tabular-nums">
              {formatRupiah(data.summary.totalNilaiJual)}
            </div>
            <div className="mt-1 text-xs text-[#4A5568]">
              Potensi nilai penjualan retail
            </div>
          </div>
          <div className="card-panel p-4">
            <div className="text-xs font-semibold text-[#7A4B00] uppercase">
              Barang Slow-Moving
            </div>
            <div className="mt-1.5 text-xl font-bold text-[#7A4B00] tabular-nums">
              {formatNumber(data.summary.jumlahSlowMoving)} SKU
            </div>
            <div className="mt-1 text-xs text-[#4A5568]">
              Tanpa barang keluar 30 hari terakhir
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab Pilihan Laporan */}
      <div
        role="tablist"
        aria-label="Jenis laporan"
        className="flex flex-wrap gap-2 border-b border-[#D9D9D2] pb-3"
      >
        {(
          [
            { id: "mutasi", label: "Mutasi Stok per Periode" },
            { id: "persediaan", label: "Nilai Persediaan" },
            { id: "slow-moving", label: "Barang Slow-Moving (30 Hari)" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={
              tab === t.id ? "btn-primary" : "btn-secondary"
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Konten Tabel Sesuai Tab */}
      <div className="card-panel overflow-hidden">
        <div className="overflow-x-auto">
          {loading && !data ? (
            <div className="p-8 text-center text-sm text-[#4A5568]">
              Menyusun laporan...
            </div>
          ) : tab === "mutasi" ? (
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold text-[#1D2430]">
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">No. Dokumen</th>
                  <th className="px-4 py-3">Jenis</th>
                  <th className="px-4 py-3">Barang</th>
                  <th className="px-4 py-3">Gudang</th>
                  <th className="px-4 py-3 text-right">Jumlah</th>
                  <th className="px-4 py-3">Alasan / Catatan</th>
                  <th className="px-4 py-3">Petugas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9D9D2]">
                {(data?.mutasi || []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-[#4A5568]"
                    >
                      Tidak ada transaksi pada rentang tanggal ini.
                    </td>
                  </tr>
                ) : (
                  (data?.mutasi || []).map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3 text-xs whitespace-nowrap tabular-nums">
                        {formatDateTimeID(m.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#4A5568]">
                        {m.referenceNo}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {m.type === "IN"
                          ? "Barang Masuk"
                          : m.type === "OUT"
                            ? "Barang Keluar"
                            : "Stok Opname"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs font-semibold text-[#1F5F8B]">
                          {m.sku}
                        </span>{" "}
                        {m.productName}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4A5568]">
                        {m.warehouseName}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold whitespace-nowrap tabular-nums">
                        {m.type === "IN"
                          ? `+${formatNumber(m.qty)}`
                          : m.type === "OUT"
                            ? `-${formatNumber(m.qty)}`
                            : m.qty > 0
                              ? `+${formatNumber(m.qty)}`
                              : formatNumber(m.qty)}{" "}
                        {m.unitSymbol}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4A5568]">
                        <div>{m.reason}</div>
                        {m.notes ? <div>{m.notes}</div> : null}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4A5568]">
                        {m.createdByName}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : tab === "persediaan" ? (
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold text-[#1D2430]">
                  <th className="px-4 py-3">Kode SKU</th>
                  <th className="px-4 py-3">Nama Barang</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Stok</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Harga Beli</th>
                  <th className="px-4 py-3 text-right">Nilai Beli</th>
                  <th className="px-4 py-3 text-right">Nilai Jual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9D9D2]">
                {(data?.persediaan || []).map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1F5F8B]">
                      {p.sku}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#1D2430]">
                      {p.name}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#4A5568]">
                      {p.categoryName}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatNumber(p.qty)} {p.unitSymbol}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3 text-right text-xs whitespace-nowrap tabular-nums text-[#4A5568]">
                      {formatRupiah(p.buyPrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold whitespace-nowrap tabular-nums">
                      {formatRupiah(p.nilaiBeli)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs whitespace-nowrap tabular-nums text-[#1E5E3A]">
                      {formatRupiah(p.nilaiJual)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold text-[#1D2430]">
                  <th className="px-4 py-3">Kode SKU</th>
                  <th className="px-4 py-3">Nama Barang</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Stok Mengendap</th>
                  <th className="px-4 py-3">Terakhir Keluar</th>
                  <th className="px-4 py-3 text-right">Nilai Tertahan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9D9D2]">
                {(data?.slowMoving || []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-[#4A5568]"
                    >
                      Seluruh barang aktif memiliki pergerakan keluar dalam 30
                      hari terakhir.
                    </td>
                  </tr>
                ) : (
                  (data?.slowMoving || []).map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1F5F8B]">
                        {p.sku}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#1D2430]">
                        {p.name}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4A5568]">
                        {p.categoryName}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {formatNumber(p.qty)} {p.unitSymbol}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4A5568]">
                        {p.terakhirKeluar
                          ? formatDateTimeID(p.terakhirKeluar)
                          : "Belum pernah keluar"}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold whitespace-nowrap tabular-nums text-[#7A4B00]">
                        {formatRupiah(p.nilaiBeli)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
