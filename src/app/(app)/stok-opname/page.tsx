"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDateTimeID, formatNumber } from "@/lib/format";
import type { UserRole } from "@/db/schema";

interface OpnameProduct {
  productId: number;
  sku: string;
  name: string;
  rackLocation: string;
  unitSymbol: string;
  systemQty: number;
}

interface OpnameHistoryRow {
  id: number;
  opnameNo: string;
  warehouseName: string;
  notes: string;
  countedItems: number;
  adjustedItems: number;
  createdByName: string;
  createdAt: string;
}

export default function StokOpnamePage() {
  const [role, setRole] = useState<UserRole>("VIEWER");
  const [warehouses, setWarehouses] = useState<
    Array<{ id: number; code: string; name: string }>
  >([]);
  const [warehouseId, setWarehouseId] = useState<string>("");
  const [items, setItems] = useState<OpnameProduct[]>([]);
  const [physicalMap, setPhysicalMap] = useState<Record<number, string>>({});
  const [notes, setNotes] = useState("");
  const [search, setSearch] = useState("");
  const [history, setHistory] = useState<OpnameHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const loadData = useCallback(async (whParam?: string) => {
    setLoading(true);
    try {
      const qs = whParam ? `?warehouseId=${whParam}` : "";
      const res = await fetch(`/api/stok-opname${qs}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setRole(json.role || "VIEWER");
      setWarehouses(json.warehouses || []);
      setWarehouseId(String(json.selectedWarehouseId || ""));
      setItems(json.items || []);
      setHistory(json.history || []);

      const initialPhysical: Record<number, string> = {};
      for (const it of json.items || []) {
        initialPhysical[it.productId] = String(it.systemQty);
      }
      setPhysicalMap(initialPhysical);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const canOpname = role === "ADMIN" || role === "STAFF_GUDANG";

  const filteredItems = items.filter((it) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      it.sku.toLowerCase().includes(q) ||
      it.name.toLowerCase().includes(q) ||
      it.rackLocation.toLowerCase().includes(q)
    );
  });

  const changedItems = items
    .map((it) => {
      const raw = physicalMap[it.productId];
      const phys = raw === "" || raw === undefined ? it.systemQty : Number(raw);
      return {
        productId: it.productId,
        systemQty: it.systemQty,
        physicalQty: Number.isFinite(phys) ? phys : it.systemQty,
        diff: (Number.isFinite(phys) ? phys : it.systemQty) - it.systemQty,
      };
    })
    .filter((row) => row.diff !== 0);

  async function handleApply() {
    if (changedItems.length === 0) {
      setBanner({
        type: "err",
        text: "Tidak ada selisih antara stok sistem dan hitungan fisik. Ubah minimal satu nilai hitungan fisik terlebih dahulu.",
      });
      return;
    }

    if (
      !confirm(
        `Terapkan penyesuaian stok untuk ${changedItems.length} barang berselisih? Transaksi koreksi akan dibuat secara permanen.`
      )
    ) {
      return;
    }

    setBanner(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/stok-opname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          warehouseId: Number(warehouseId),
          notes,
          items: items.map((it) => ({
            productId: it.productId,
            physicalQty: Number(physicalMap[it.productId] ?? it.systemQty),
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({
          type: "err",
          text: json.error || "Gagal menerapkan penyesuaian opname.",
        });
        return;
      }

      setNotes("");
      setBanner({
        type: "ok",
        text: `Stok opname ${json.opname?.opnameNo} selesai. ${json.adjustedCount} barang disesuaikan melalui transaksi koreksi.`,
      });
      await loadData(warehouseId);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D9D9D2] pb-5">
        <h1 className="text-2xl font-bold text-[#1D2430]">Stok Opname</h1>
        <p className="mt-1 text-sm text-[#4A5568]">
          Pilih gudang, masukkan hasil hitungan fisik per barang, periksa
          selisih, lalu terapkan penyesuaian sebagai transaksi koreksi resmi.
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

      {/* Kontrol Gudang & Catatan */}
      <div className="card-panel grid gap-4 p-4 md:grid-cols-12">
        <div className="md:col-span-4">
          <label
            htmlFor="opname-gudang"
            className="mb-1 block text-xs font-semibold text-[#1D2430]"
          >
            Pilih Gudang
          </label>
          <select
            id="opname-gudang"
            value={warehouseId}
            onChange={(e) => {
              setWarehouseId(e.target.value);
              loadData(e.target.value);
            }}
            className="input-field"
          >
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.code} — {w.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-4">
          <label
            htmlFor="opname-cari"
            className="mb-1 block text-xs font-semibold text-[#1D2430]"
          >
            Cari Barang / Lokasi Rak
          </label>
          <input
            id="opname-cari"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ketik SKU, nama barang, atau rak..."
            className="input-field"
          />
        </div>

        <div className="md:col-span-4">
          <label
            htmlFor="opname-catatan"
            className="mb-1 block text-xs font-semibold text-[#1D2430]"
          >
            Catatan Opname
          </label>
          <input
            id="opname-catatan"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Opname akhir bulan zona A-E"
            className="input-field"
            disabled={!canOpname}
          />
        </div>
      </div>

      {/* Tabel Hitungan Fisik */}
      <section className="card-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D9D9D2] px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-[#1D2430]">
              Lembar Hitung Fisik
            </h2>
            <p className="text-xs text-[#4A5568]">
              Barang dengan selisih saat ini:{" "}
              <strong>{changedItems.length}</strong> dari {items.length} barang.
            </p>
          </div>
          {canOpname ? (
            <button
              type="button"
              disabled={submitting || changedItems.length === 0}
              onClick={handleApply}
              className="btn-primary"
            >
              {submitting
                ? "Menerapkan..."
                : `Terapkan penyesuaian (${changedItems.length})`}
            </button>
          ) : (
            <span className="text-xs font-medium text-[#4A5568]">
              Peran Viewer hanya dapat melihat lembar opname
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold text-[#1D2430]">
                <th className="px-4 py-3">Kode SKU</th>
                <th className="px-4 py-3">Nama Barang</th>
                <th className="px-4 py-3">Lokasi Rak</th>
                <th className="px-4 py-3 text-right">Stok Sistem</th>
                <th className="w-40 px-4 py-3 text-right">Hitungan Fisik</th>
                <th className="px-4 py-3 text-right">Selisih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9D9D2]">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#4A5568]">
                    Memuat daftar barang gudang...
                  </td>
                </tr>
              ) : (
                filteredItems.map((it) => {
                  const valStr =
                    physicalMap[it.productId] ?? String(it.systemQty);
                  const phys = valStr === "" ? 0 : Number(valStr);
                  const diff = (Number.isFinite(phys) ? phys : it.systemQty) - it.systemQty;

                  return (
                    <tr
                      key={it.productId}
                      className={
                        diff !== 0 ? "bg-[#FBEFD5]/40" : "hover:bg-[#F5F5F2]/60"
                      }
                    >
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#1D2430]">
                        {it.sku}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#1D2430]">
                        {it.name}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-[#4A5568]">
                        {it.rackLocation}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#1D2430]">
                        {formatNumber(it.systemQty)} {it.unitSymbol}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <label
                          htmlFor={`phys-${it.productId}`}
                          className="sr-only"
                        >
                          Hitungan fisik {it.sku}
                        </label>
                        <input
                          id={`phys-${it.productId}`}
                          type="number"
                          min={0}
                          disabled={!canOpname}
                          value={valStr}
                          onChange={(e) =>
                            setPhysicalMap((prev) => ({
                              ...prev,
                              [it.productId]: e.target.value,
                            }))
                          }
                          className="input-field text-right font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-sm font-semibold whitespace-nowrap tabular-nums">
                        {diff === 0 ? (
                          <span className="text-[#4A5568]">0</span>
                        ) : diff > 0 ? (
                          <span className="rounded-[4px] bg-[#E3F1E8] px-2 py-0.5 text-[#1E5E3A]">
                            +{formatNumber(diff)} {it.unitSymbol}
                          </span>
                        ) : (
                          <span className="rounded-[4px] bg-[#FBE3E0] px-2 py-0.5 text-[#8A1F17]">
                            {formatNumber(diff)} {it.unitSymbol}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Riwayat Stok Opname */}
      <section className="card-panel">
        <div className="border-b border-[#D9D9D2] px-5 py-3.5">
          <h2 className="text-base font-semibold text-[#1D2430]">
            Riwayat Stok Opname
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold text-[#1D2430]">
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">No. Opname</th>
                <th className="px-4 py-3">Gudang</th>
                <th className="px-4 py-3 text-right">Barang Disesuaikan</th>
                <th className="px-4 py-3">Petugas</th>
                <th className="px-4 py-3">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9D9D2]">
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-3 text-xs whitespace-nowrap tabular-nums">
                    {formatDateTimeID(h.createdAt)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1F5F8B]">
                    {h.opnameNo}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#1D2430]">
                    {h.warehouseName}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                    {h.adjustedItems} / {h.countedItems} barang
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4A5568]">
                    {h.createdByName}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4A5568]">
                    {h.notes || "-"}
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
