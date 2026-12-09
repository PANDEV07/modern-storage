"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Database,
  ShieldCheck,
  UserPlus,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  UserCheck,
} from "lucide-react";
import { Modal } from "@/components/Modal";

interface UserRow {
  id: number;
  name: string;
  email: string;
  role: "admin" | "staff";
  warehouseId: number | null;
  warehouseName: string;
  isActive: boolean;
  createdAt: string;
}

interface DbStatus {
  mode: "turso" | "local-sqlite" | "vercel-tmp-sqlite";
  label: string;
  persistent: boolean;
  urlDisplay: string;
}

interface WarehouseOpt {
  id: number;
  code: string;
  name: string;
}

export default function SettingsPage() {
  const [me, setMe] = useState<{
    id: number;
    name: string;
    email: string;
    role: "admin" | "staff";
  } | null>(null);
  const [dbInfo, setDbInfo] = useState<DbStatus | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseOpt[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "staff" as "admin" | "staff",
    warehouseId: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      if (meRes.ok) {
        const meJson = await meRes.json();
        setMe(meJson.user);
        setDbInfo(meJson.database);

        if (meJson.user?.role === "admin") {
          const usersRes = await fetch("/api/users", { cache: "no-store" });
          if (usersRes.ok) {
            const uJson = await usersRes.json();
            setUsers(uJson.users || []);
            setWarehouses(uJson.warehouses || []);
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
          warehouseId: form.warehouseId ? Number(form.warehouseId) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menambahkan pengguna");
        return;
      }
      setModalOpen(false);
      setForm({ name: "", email: "", password: "", role: "staff", warehouseId: "" });
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleUser(u: UserRow) {
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    if (!res.ok) {
      const j = await res.json();
      alert(j.error || "Gagal memperbarui status akun");
      return;
    }
    await loadData();
  }

  async function handleResetDemo() {
    if (
      !confirm(
        "Reset database SQLite kembali ke data demo gudang retail awal? Perubahan yang sudah dibuat akan diganti."
      )
    ) {
      return;
    }
    setResetting(true);
    try {
      const res = await fetch("/api/system/reset", { method: "POST" });
      if (res.ok) {
        alert("Data demo berhasil dipulihkan.");
        await loadData();
      }
    } finally {
      setResetting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Tim & Pengaturan Sistem
        </h2>
        <p className="text-sm text-slate-500">
          Status koneksi database SQLite / Turso, hak akses peran, dan manajemen
          akun tim gudang.
        </p>
      </div>

      {/* Status Database */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  {dbInfo?.label || "Mesin SQLite"}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    dbInfo?.persistent
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {dbInfo?.persistent ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <AlertTriangle className="h-3 w-3" />
                  )}
                  {dbInfo?.persistent ? "Permanen" : "Mode Demo Sementara"}
                </span>
              </div>
              <p className="mt-1 font-mono text-xs text-slate-500">
                Endpoint: {dbInfo?.urlDisplay}
              </p>
            </div>
          </div>

          {me?.role === "admin" ? (
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={resetting}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {resetting ? "Memulihkan..." : "Reset Data Demo"}
            </button>
          ) : null}
        </div>

        <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-600">
          <div className="font-semibold text-slate-800">
            Persistensi SQLite Produksi di Vercel (Turso libSQL)
          </div>
          <p className="mt-1 leading-relaxed">
            Secara lokal, aplikasi menyimpan data ke{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-slate-800">
              ./data/modern-storage.db
            </code>
            . Di Vercel, tambahkan variabel{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-slate-800">
              TURSO_DATABASE_URL
            </code>{" "}
            dan{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-slate-800">
              TURSO_AUTH_TOKEN
            </code>{" "}
            di Project Settings → Environment Variables untuk terhubung ke cloud
            SQLite Turso secara permanen tanpa mengubah kode.
          </p>
        </div>
      </div>

      {/* Ringkasan Hak Akses */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-sm font-bold text-indigo-900">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            Peran Administrator
          </div>
          <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
            <li>• Menambah, mengubah, dan menghapus SKU serta harga retail</li>
            <li>• Menambah dan mengatur fasilitas gudang & jumlah zona</li>
            <li>• Mengelola supplier, Purchase Order, dan pergerakan stok</li>
            <li>• Menambah/menonaktifkan akun tim & mengunduh laporan CSV</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
            <UserCheck className="h-4 w-4 text-emerald-600" />
            Peran Staf Gudang
          </div>
          <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
            <li>• Memantau stok real-time, lokasi rak, dan peringatan restok</li>
            <li>• Mencatat stok masuk, keluar ke gerai, dan transfer gudang</li>
            <li>• Melakukan stock opname & menerima barang Purchase Order</li>
            <li>• Dilindungi dari penghapusan master SKU, gudang, atau akun</li>
          </ul>
        </div>
      </div>

      {/* Manajemen Tim (Admin) */}
      {me?.role === "admin" ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Akun Tim ({users.length})
              </h3>
              <p className="text-xs text-slate-500">
                Kelola kredensial akun staf gudang dan administrator
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setError("");
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <UserPlus className="h-4 w-4" />
              Tambah Anggota Tim
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3">Nama & Email</th>
                  <th className="px-4 py-3">Peran</th>
                  <th className="px-4 py-3">Gudang Tugas</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {u.name}
                      </div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          u.role === "admin"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {u.role === "admin" ? "Administrator" : "Staf Gudang"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {u.warehouseName === "All Warehouses"
                        ? "Semua Gudang"
                        : u.warehouseName}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`text-xs font-semibold ${
                          u.isActive ? "text-emerald-600" : "text-slate-400"
                        }`}
                      >
                        {u.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      {u.id === me.id ? (
                        <span className="text-xs text-slate-400">Anda</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleUser(u)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Masuk sebagai <strong>{me?.name}</strong> ({me?.email}) dengan hak
          akses <strong>Staf Gudang</strong>. Hubungi Administrator untuk
          mengelola akun tim atau mereset data sistem.
        </div>
      )}

      {/* Modal Tambah Anggota */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tambah Anggota Tim"
        subtitle="Buat akun login baru untuk Administrator atau Staf Gudang."
      >
        <form onSubmit={handleAddUser} className="space-y-4">
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nama Lengkap *
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Email Kerja *
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Kata Sandi Sementara (min. 6 karakter) *
            </label>
            <input
              type="password"
              minLength={6}
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Peran
              </label>
              <select
                value={form.role}
                onChange={(e) =>
                  setForm({
                    ...form,
                    role: e.target.value as "admin" | "staff",
                  })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                <option value="staff">Staf Gudang</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Gudang Utama
              </label>
              <select
                value={form.warehouseId}
                onChange={(e) =>
                  setForm({ ...form, warehouseId: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                <option value="">Semua Gudang</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? "Membuat..." : "Buat Akun"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
