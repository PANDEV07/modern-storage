"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { z } from "zod";
import { Modal } from "@/components/Modal";
import { supplierSchema } from "@/lib/validators";
import type { UserRole } from "@/db/schema";

interface SupplierRow {
  id: number;
  name: string;
  contactName: string;
  phone: string;
  address: string;
  transactionCount: number;
}

type SupplierFormValues = z.input<typeof supplierSchema>;

export default function PemasokPage() {
  const [role, setRole] = useState<UserRole>("VIEWER");
  const [items, setItems] = useState<SupplierRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const [submitError, setSubmitError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SupplierFormValues>({
    resolver: zodResolver(supplierSchema),
    defaultValues: { name: "", contactName: "", phone: "", address: "" },
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/pemasok", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setRole(json.role || "VIEWER");
      setItems(json.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    setSubmitError("");
    reset({ name: "", contactName: "", phone: "", address: "" });
    setModalOpen(true);
  }

  function openEdit(row: SupplierRow) {
    setEditing(row);
    setSubmitError("");
    reset({
      name: row.name,
      contactName: row.contactName,
      phone: row.phone,
      address: row.address,
    });
    setModalOpen(true);
  }

  async function onSubmit(values: SupplierFormValues) {
    setSubmitError("");
    const url = editing ? `/api/pemasok/${editing.id}` : "/api/pemasok";
    const method = editing ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const json = await res.json();
    if (!res.ok) {
      setSubmitError(json.error || "Gagal menyimpan pemasok");
      return;
    }
    setModalOpen(false);
    await loadData();
  }

  async function handleDelete(row: SupplierRow) {
    if (!confirm(`Hapus pemasok "${row.name}"?`)) return;
    const res = await fetch(`/api/pemasok/${row.id}`, { method: "DELETE" });
    if (!res.ok) {
      const j = await res.json();
      alert(j.error || "Gagal menghapus pemasok");
      return;
    }
    await loadData();
  }

  const filtered = items.filter((s) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.contactName.toLowerCase().includes(q) ||
      s.phone.toLowerCase().includes(q) ||
      s.address.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[#D9D9D2] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1D2430]">Pemasok</h1>
          <p className="mt-1 text-sm text-[#4A5568]">
            Daftar perusahaan pemasok barang, kontak penanggung jawab, telepon,
            dan alamat pengiriman.
          </p>
        </div>
        {role === "ADMIN" ? (
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Tambah Pemasok
          </button>
        ) : null}
      </div>

      <div className="card-panel p-4">
        <label
          htmlFor="cari-pemasok"
          className="mb-1 block text-xs font-semibold text-[#1D2430]"
        >
          Cari Pemasok
        </label>
        <input
          id="cari-pemasok"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama perusahaan, kontak, telepon, atau kota..."
          className="input-field max-w-md"
        />
      </div>

      <div className="card-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold text-[#1D2430]">
                <th className="px-4 py-3">Nama Pemasok</th>
                <th className="px-4 py-3">Kontak</th>
                <th className="px-4 py-3">Telepon</th>
                <th className="px-4 py-3">Alamat</th>
                <th className="px-4 py-3 text-right">Transaksi Masuk</th>
                {role === "ADMIN" ? (
                  <th className="px-4 py-3 text-right">Aksi</th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9D9D2]">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#4A5568]">
                    Memuat daftar pemasok...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#4A5568]">
                    Tidak ada pemasok ditemukan.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F5F5F2]/60">
                    <td className="px-4 py-3 font-semibold text-[#1D2430]">
                      {s.name}
                    </td>
                    <td className="px-4 py-3 text-[#1D2430]">
                      {s.contactName}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap text-[#1D2430]">
                      {s.phone}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#4A5568]">
                      {s.address || "-"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-[#1D2430]">
                      {s.transactionCount}
                    </td>
                    {role === "ADMIN" ? (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            aria-label={`Ubah ${s.name}`}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] border border-[#D9D9D2] bg-white text-[#1D2430] hover:bg-[#F0F0EB]"
                          >
                            <Pencil className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(s)}
                            aria-label={`Hapus ${s.name}`}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] border border-[#D9D9D2] bg-white text-[#8A1F17] hover:bg-[#FBE3E0]"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Ubah Data Pemasok" : "Tambah Pemasok Baru"}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {submitError ? (
            <div
              role="alert"
              className="rounded-[4px] border border-[#8A1F17] bg-[#FBE3E0] px-3 py-2 text-sm text-[#8A1F17]"
            >
              {submitError}
            </div>
          ) : null}

          <div>
            <label
              htmlFor="sup-nama"
              className="mb-1 block text-xs font-semibold text-[#1D2430]"
            >
              Nama Perusahaan Pemasok *
            </label>
            <input id="sup-nama" {...register("name")} className="input-field" />
            {errors.name ? (
              <p className="mt-1 text-xs text-[#8A1F17]">
                {errors.name.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sup-kontak"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Nama Kontak (PIC) *
              </label>
              <input
                id="sup-kontak"
                {...register("contactName")}
                className="input-field"
              />
              {errors.contactName ? (
                <p className="mt-1 text-xs text-[#8A1F17]">
                  {errors.contactName.message}
                </p>
              ) : null}
            </div>
            <div>
              <label
                htmlFor="sup-telp"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Telepon *
              </label>
              <input
                id="sup-telp"
                {...register("phone")}
                className="input-field font-mono"
              />
              {errors.phone ? (
                <p className="mt-1 text-xs text-[#8A1F17]">
                  {errors.phone.message}
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <label
              htmlFor="sup-alamat"
              className="mb-1 block text-xs font-semibold text-[#1D2430]"
            >
              Alamat
            </label>
            <textarea
              id="sup-alamat"
              rows={3}
              {...register("address")}
              className="input-field py-2"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary"
            >
              {isSubmitting ? "Menyimpan..." : "Simpan Pemasok"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
