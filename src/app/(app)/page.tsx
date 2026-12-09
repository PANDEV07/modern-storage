"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, ArrowUpFromLine } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTimeID, formatNumber, formatRupiah } from "@/lib/format";
import type { MovementType, UserRole } from "@/db/schema";

interface RingkasanResponse {
  role: UserRole;
  warehouses: Array<{ id: number; code: string; name: string }>;
  kpi: {
    jumlahSku: number;
    nilaiPersediaan: number;
    jumlahMenipis: number;
    jumlahHabis: number;
  };
  perluDipesan: Array<{
    id: number;
    sku: string;
    name: string;
    categoryName: string;
    unitSymbol: string;
    rackLocation: string;
    qty: number;
    minStock: number;
    status: "MENIPIS" | "HABIS";
  }>;
  pergerakanTerakhir: Array<{
    id: number;
    createdAt: string;
    type: MovementType;
    referenceNo: string;
    sku: string;
    productName: string;
    unitSymbol: string;
    warehouseName: string;
    qty: number;
    reason: string;
    createdByName: string;
  }>;
}

const JENIS_LABEL: Record<MovementType, string> = {
  IN: "Barang Masuk",
  OUT: "Barang Keluar",
  ADJUSTMENT: "Stok Opname",
};

export default function RingkasanPage() {
  const [warehouseId, setWarehouseId] = useState("all");
  const [data, setData] = useState<RingkasanResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/ringkasan?warehouseId=${warehouseId}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Gagal memuat data ringkasan");
      const json: RingkasanResponse = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  }, [warehouseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const canTransact =
    data?.role === "ADMIN" || data?.role === "STAFF_GUDANG";

  return (
    <div className="space-y-6">
      {/* Header + Pemilih Gudang + Aksi Cepat */}
      <div className="flex flex-col gap-4 border-b border-[#D9D9D2] pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1D2430]">Ringkasan</h1>
          <p className="mt-1 text-sm text-[#4A5568]">
            Kondisi persediaan barang dan aktivitas mutasi gudang terkini.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <div className="min-w-[220px]">
            <label
              htmlFor="pilih-gudang"
              className="mb-1 block text-xs font-semibold text-[#1D2430]"
            >
              Gudang
            </label>
            <select
              id="pilih-gudang"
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

          {canTransact ? (
            <div className="flex flex-wrap gap-2">
              <Link href="/barang-keluar" className="btn-secondary">
                <ArrowUpFromLine className="h-4 w-4" strokeWidth={1.75} />
                Barang Keluar
              </Link>
              <Link href="/barang-masuk" className="btn-primary">
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                Barang Masuk
              </Link>
            </div>
          ) : null}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-[4px] border border-[#8A1F17] bg-[#FBE3E0] px-4 py-3 text-sm font-medium text-[#8A1F17]"
        >
          {error}
        </div>
      ) : null}

      {/* 4 Kartu Angka */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-panel p-5">
          <div className="text-xs font-semibold tracking-wide text-[#4A5568] uppercase">
            Jumlah SKU Aktif
          </div>
          <div className="mt-2 text-2xl font-bold text-[#1D2430] tabular-nums">
            {loading && !data ? "—" : formatNumber(data?.kpi.jumlahSku ?? 0)}
          </div>
          <div className="mt-1 text-xs text-[#4A5568]">
            Barang terdaftar aktif
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="text-xs font-semibold tracking-wide text-[#4A5568] uppercase">
            Nilai Persediaan
          </div>
          <div className="mt-2 text-2xl font-bold text-[#1D2430] tabular-nums">
            {loading && !data
              ? "—"
              : formatRupiah(data?.kpi.nilaiPersediaan ?? 0)}
          </div>
          <div className="mt-1 text-xs text-[#4A5568]">
            Berdasarkan harga beli
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="text-xs font-semibold tracking-wide text-[#7A4B00] uppercase">
            Stok Menipis
          </div>
          <div className="mt-2 text-2xl font-bold text-[#7A4B00] tabular-nums">
            {loading && !data
              ? "—"
              : formatNumber(data?.kpi.jumlahMenipis ?? 0)}
          </div>
          <div className="mt-1 text-xs text-[#4A5568]">
            Stok &le; stok minimum
          </div>
        </div>

        <div className="card-panel p-5">
          <div className="text-xs font-semibold tracking-wide text-[#8A1F17] uppercase">
            Stok Habis
          </div>
          <div className="mt-2 text-2xl font-bold text-[#8A1F17] tabular-nums">
            {loading && !data ? "—" : formatNumber(data?.kpi.jumlahHabis ?? 0)}
          </div>
          <div className="mt-1 text-xs text-[#4A5568]">
            Stok sama dengan 0
          </div>
        </div>
      </div>

      {/* Tabel Perlu Dipesan Ulang */}
      <section className="card-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9D9D2] px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-[#1D2430]">
              Perlu dipesan ulang
            </h2>
            <p className="text-xs text-[#4A5568]">
              Daftar barang dengan jumlah stok kurang dari atau sama dengan stok
              minimum.
            </p>
          </div>
          <span className="text-xs font-semibold text-[#4A5568]">
            {data ? `${data.perluDipesan.length} barang` : ""}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold text-[#1D2430]">
                <th className="px-4 py-3">Kode SKU</th>
                <th className="px-4 py-3">Nama Barang</th>
                <th className="px-4 py-3">Lokasi Rak</th>
                <th className="px-4 py-3 text-right">Stok</th>
                <th className="px-4 py-3 text-right">Stok Minimum</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9D9D2]">
              {loading && !data ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#4A5568]">
                    Memuat data persediaan...
                  </td>
                </tr>
              ) : data && data.perluDipesan.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#4A5568]">
                    Seluruh stok berada di atas batas minimum.
                  </td>
                </tr>
              ) : (
                (data?.perluDipesan || []).map((item) => (
                  <tr key={item.id} className="hover:bg-[#F5F5F2]/60">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1D2430]">
                      {item.sku}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#1D2430]">
                        {item.name}
                      </div>
                      <div className="text-xs text-[#4A5568]">
                        {item.categoryName}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#1D2430]">
                      {item.rackLocation}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatNumber(item.qty)} {item.unitSymbol}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#4A5568]">
                      {formatNumber(item.minStock)} {item.unitSymbol}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canTransact ? (
                        <Link
                          href={`/barang-masuk?productId=${item.id}${warehouseId !== "all" ? `&warehouseId=${warehouseId}` : ""}`}
                          className="btn-secondary min-h-[44px] px-3 text-xs"
                        >
                          Buat pesanan
                        </Link>
                      ) : (
                        <span className="text-xs text-[#4A5568]">
                          Hanya lihat
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tabel Pergerakan Terakhir (10 transaksi) */}
      <section className="card-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9D9D2] px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-[#1D2430]">
              Pergerakan terakhir
            </h2>
            <p className="text-xs text-[#4A5568]">
              10 transaksi mutasi stok terbaru yang tercatat pada sistem.
            </p>
          </div>
          <Link
            href="/laporan"
            className="text-xs font-semibold text-[#1F5F8B] underline underline-offset-2"
          >
            Lihat laporan lengkap
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold text-[#1D2430]">
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">No. Dokumen</th>
                <th className="px-4 py-3">Jenis</th>
                <th className="px-4 py-3">Barang</th>
                <th className="px-4 py-3">Gudang</th>
                <th className="px-4 py-3 text-right">Jumlah</th>
                <th className="px-4 py-3">Petugas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9D9D2]">
              {loading && !data ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#4A5568]">
                    Memuat transaksi terbaru...
                  </td>
                </tr>
              ) : (data?.pergerakanTerakhir || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#4A5568]">
                    Belum ada transaksi tercatat.
                  </td>
                </tr>
              ) : (
                (data?.pergerakanTerakhir || []).map((m) => {
                  const sign =
                    m.type === "IN"
                      ? "+"
                      : m.type === "OUT"
                        ? "-"
                        : m.qty > 0
                          ? "+"
                          : "";
                  return (
                    <tr key={m.id} className="hover:bg-[#F5F5F2]/60">
                      <td className="px-4 py-3 text-xs whitespace-nowrap tabular-nums text-[#1D2430]">
                        {formatDateTimeID(m.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#4A5568]">
                        {m.referenceNo}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-[#1D2430]">
                        {JENIS_LABEL[m.type]}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs font-semibold text-[#1F5F8B]">
                          {m.sku}
                        </span>{" "}
                        <span className="text-sm text-[#1D2430]">
                          {m.productName}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4A5568]">
                        {m.warehouseName}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-semibold whitespace-nowrap tabular-nums text-[#1D2430]">
                        {sign}
                        {formatNumber(m.qty)} {m.unitSymbol}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4A5568]">
                        {m.createdByName}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
