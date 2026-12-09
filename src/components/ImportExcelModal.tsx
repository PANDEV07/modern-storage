"use client";

import { useState } from "react";
import { Download, Upload } from "lucide-react";
import { Modal } from "@/components/Modal";
import { formatNumber, formatRupiah } from "@/lib/format";

interface PreviewRow {
  rowNumber: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  rackLocation: string;
  minStock: number;
  buyPrice: number;
  sellPrice: number;
  initialStock: number;
  warehouseCode: string;
  isActive: boolean;
  action: "BARU" | "PERBARUI";
  errors: string[];
}

interface PreviewResponse {
  filename: string;
  totalRows: number;
  validCount: number;
  errorCount: number;
  rows: PreviewRow[];
}

interface ImportExcelModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (message: string) => void;
}

export function ImportExcelModal({
  open,
  onClose,
  onImported,
}: ImportExcelModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState("");

  function handleResetAndClose() {
    setSelectedFile(null);
    setPreview(null);
    setError("");
    onClose();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    setPreview(null);
    setError("");
    if (!file) return;

    setLoadingPreview(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("mode", "preview");

      const res = await fetch("/api/barang/import", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal membaca file Excel.");
        return;
      }
      setPreview(json);
    } catch {
      setError("Terjadi gangguan saat membaca file.");
    } finally {
      setLoadingPreview(false);
    }
  }

  async function handleCommit() {
    if (!selectedFile || !preview || preview.validCount === 0) return;
    setError("");
    setCommitting(true);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("mode", "commit");

      const res = await fetch("/api/barang/import", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menyimpan data impor.");
        return;
      }

      const s = json.summary;
      const msg = `Impor selesai (${s.referenceNo}): ${s.createdCount} SKU baru, ${s.updatedCount} SKU diperbarui, ${s.stockMovementsCount} transaksi stok awal dicatat.`;
      setSelectedFile(null);
      setPreview(null);
      onImported(msg);
      onClose();
    } catch {
      setError("Terjadi gangguan saat mengimpor data.");
    } finally {
      setCommitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleResetAndClose}
      title="Import Data Barang dari Excel (.xlsx / .csv)"
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-3 rounded-[4px] border border-[#D9D9D2] bg-[#F5F5F2] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-[#1D2430]">
            <div className="font-semibold">
              Langkah 1: Siapkan file sesuai format kolom sistem
            </div>
            <p className="mt-1 text-[#4A5568]">
              Kategori dan satuan baru akan dibuat otomatis. Jika kolom{" "}
              <strong>Stok Awal</strong> diisi &gt; 0, sistem otomatis mencatat
              transaksi <strong>Barang Masuk (Import Excel)</strong>.
            </p>
          </div>
          <a
            href="/api/barang/import"
            className="btn-secondary shrink-0 text-xs"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            Unduh Template (.xlsx)
          </a>
        </div>

        <div>
          <label
            htmlFor="import-excel-file"
            className="mb-1.5 block text-xs font-semibold text-[#1D2430]"
          >
            Langkah 2: Pilih File Excel (.xlsx) atau CSV (.csv)
          </label>
          <input
            id="import-excel-file"
            type="file"
            accept=".xlsx,.csv"
            onChange={handleFileChange}
            className="input-field py-2 text-xs file:mr-3 file:rounded-[4px] file:border file:border-[#1D2430] file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#1D2430]"
          />
        </div>

        {loadingPreview ? (
          <div className="rounded-[4px] border border-[#D9D9D2] p-6 text-center text-sm text-[#4A5568]">
            Membaca dan memvalidasi baris file...
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="rounded-[4px] border border-[#8A1F17] bg-[#FBE3E0] px-3.5 py-2.5 text-sm font-medium text-[#8A1F17]"
          >
            {error}
          </div>
        ) : null}

        {preview ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-semibold text-[#1D2430]">
                Pratinjau: {preview.filename} ({preview.totalRows} baris)
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-[4px] bg-[#E3F1E8] px-2.5 py-1 font-semibold text-[#1E5E3A]">
                  Valid: {preview.validCount}
                </span>
                {preview.errorCount > 0 ? (
                  <span className="rounded-[4px] bg-[#FBE3E0] px-2.5 py-1 font-semibold text-[#8A1F17]">
                    Bermasalah: {preview.errorCount} (dilewati)
                  </span>
                ) : null}
              </div>
            </div>

            <div className="max-h-72 overflow-auto rounded-[4px] border border-[#D9D9D2]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 border-b border-[#D9D9D2] bg-[#F0F0EB] font-semibold text-[#1D2430]">
                  <tr>
                    <th className="px-3 py-2">Baris</th>
                    <th className="px-3 py-2">Kode SKU</th>
                    <th className="px-3 py-2">Nama Barang</th>
                    <th className="px-3 py-2">Kategori / Satuan</th>
                    <th className="px-3 py-2 text-right">Harga Beli</th>
                    <th className="px-3 py-2 text-right">Stok Awal</th>
                    <th className="px-3 py-2">Tindakan</th>
                    <th className="px-3 py-2">Validasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9D9D2]">
                  {preview.rows.map((r) => {
                    const hasErr = r.errors.length > 0;
                    return (
                      <tr
                        key={`${r.rowNumber}-${r.sku}`}
                        className={hasErr ? "bg-[#FBE3E0]/40" : ""}
                      >
                        <td className="px-3 py-2 font-mono text-[#4A5568]">
                          {r.rowNumber}
                        </td>
                        <td className="px-3 py-2 font-mono font-semibold text-[#1D2430]">
                          {r.sku || "-"}
                        </td>
                        <td className="px-3 py-2 font-medium text-[#1D2430]">
                          {r.name || "-"}
                        </td>
                        <td className="px-3 py-2 text-[#4A5568]">
                          {r.category} / {r.unit}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                          {formatRupiah(r.buyPrice)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {r.initialStock > 0
                            ? `+${formatNumber(r.initialStock)} ${r.warehouseCode || ""}`
                            : "0"}
                        </td>
                        <td className="px-3 py-2 font-semibold text-[#1F5F8B]">
                          {r.action === "BARU" ? "SKU Baru" : "Perbarui"}
                        </td>
                        <td className="px-3 py-2">
                          {hasErr ? (
                            <span className="font-semibold text-[#8A1F17]">
                              {r.errors.join("; ")}
                            </span>
                          ) : (
                            <span className="font-semibold text-[#1E5E3A]">
                              Valid
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-[#D9D9D2] pt-4">
          <button
            type="button"
            onClick={handleResetAndClose}
            className="btn-secondary"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={committing || !preview || preview.validCount === 0}
            onClick={handleCommit}
            className="btn-primary"
          >
            <Upload className="h-4 w-4" strokeWidth={1.75} />
            {committing
              ? "Mengimpor..."
              : preview
                ? `Impor ${preview.validCount} Baris Valid`
                : "Impor Data"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
