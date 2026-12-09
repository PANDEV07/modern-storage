"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { UserRole } from "@/db/schema";

interface SettingsData {
  role: UserRole;
  currentUserId: number;
  database: {
    mode: string;
    label: string;
    persistent: boolean;
    urlDisplay: string;
  };
  warehouses: Array<{
    id: number;
    code: string;
    name: string;
    address: string;
    isActive: boolean;
  }>;
  categories: Array<{ id: number; name: string }>;
  units: Array<{ id: number; name: string; symbol: string }>;
  users: Array<{
    id: number;
    name: string;
    email: string;
    role: UserRole;
    isActive: boolean;
  }>;
}

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Admin",
  STAFF_GUDANG: "Staf Gudang",
  VIEWER: "Viewer",
};

export default function PengaturanPage() {
  const [tab, setTab] = useState<"gudang" | "kategori" | "satuan" | "pengguna">(
    "gudang"
  );
  const [data, setData] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Forms state
  const [whForm, setWhForm] = useState({ code: "", name: "", address: "" });
  const [catName, setCatName] = useState("");
  const [unitForm, setUnitForm] = useState({ name: "", symbol: "" });
  const [userForm, setUserForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "STAFF_GUDANG" as UserRole,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/pengaturan", { cache: "no-store" });
      if (!res.ok) return;
      const json: SettingsData = await res.json();
      setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isAdmin = data?.role === "ADMIN";

  async function postEntity(
    payload: Record<string, unknown>,
    successMsg: string,
    onDone: () => void
  ) {
    setBanner(null);
    const res = await fetch("/api/pengaturan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner({ type: "err", text: json.error || "Gagal menyimpan data" });
      return;
    }
    onDone();
    setBanner({ type: "ok", text: successMsg });
    await loadData();
  }

  async function patchEntity(payload: Record<string, unknown>) {
    setBanner(null);
    const res = await fetch("/api/pengaturan", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner({ type: "err", text: json.error || "Gagal memperbarui data" });
      return;
    }
    await loadData();
  }

  async function deleteEntity(entity: "category" | "unit", id: number) {
    if (!confirm("Hapus data master ini?")) return;
    setBanner(null);
    const res = await fetch(`/api/pengaturan?entity=${entity}&id=${id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner({ type: "err", text: json.error || "Gagal menghapus" });
      return;
    }
    setBanner({ type: "ok", text: "Data berhasil dihapus." });
    await loadData();
  }

  return (
    <div className="space-y-5">
      <div className="border-b border-[#D9D9D2] pb-5">
        <h1 className="text-2xl font-bold text-[#1D2430]">Pengaturan</h1>
        <p className="mt-1 text-sm text-[#4A5568]">
          Kelola daftar gudang, kategori barang, satuan, serta akun pengguna dan
          hak akses.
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

      {/* Info Koneksi Database */}
      {data?.database ? (
        <div className="card-panel flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
          <div>
            <span className="font-semibold text-[#1D2430]">
              Database Aktif: {data.database.label}
            </span>{" "}
            <span className="font-mono text-[#4A5568]">
              ({data.database.urlDisplay})
            </span>
          </div>
          <span
            className="rounded-[4px] px-2 py-0.5 font-semibold"
            style={{
              backgroundColor: data.database.persistent ? "#E3F1E8" : "#FBEFD5",
              color: data.database.persistent ? "#1E5E3A" : "#7A4B00",
            }}
          >
            {data.database.persistent
              ? "Permanen"
              : "Mode Sementara (Siap Turso libSQL)"}
          </span>
        </div>
      ) : null}

      {/* Tab Navigasi */}
      <div role="tablist" className="flex flex-wrap gap-2 border-b border-[#D9D9D2] pb-3">
        {(
          [
            { id: "gudang", label: "Gudang" },
            { id: "kategori", label: "Kategori" },
            { id: "satuan", label: "Satuan" },
            { id: "pengguna", label: "Pengguna" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={tab === t.id ? "btn-primary" : "btn-secondary"}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!loading && !isAdmin ? (
        <div className="card-panel p-4 text-xs text-[#4A5568]">
          Anda masuk sebagai <strong>{data ? ROLE_LABELS[data.role] : "-"}</strong>.
          Perubahan data master Pengaturan hanya dapat dilakukan oleh{" "}
          <strong>Admin</strong>.
        </div>
      ) : null}

      {loading && !data ? (
        <div className="card-panel p-8 text-center text-sm text-[#4A5568]">
          Memuat pengaturan...
        </div>
      ) : tab === "gudang" ? (
        <div className="space-y-4">
          {isAdmin ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                postEntity(
                  { entity: "warehouse", ...whForm, isActive: true },
                  "Gudang baru berhasil ditambahkan.",
                  () => setWhForm({ code: "", name: "", address: "" })
                );
              }}
              className="card-panel grid gap-3 p-4 md:grid-cols-12"
            >
              <div className="md:col-span-2">
                <label
                  htmlFor="wh-kode"
                  className="mb-1 block text-xs font-semibold"
                >
                  Kode Gudang *
                </label>
                <input
                  id="wh-kode"
                  required
                  value={whForm.code}
                  onChange={(e) =>
                    setWhForm({ ...whForm, code: e.target.value })
                  }
                  placeholder="GDG-BDG"
                  className="input-field font-mono uppercase"
                />
              </div>
              <div className="md:col-span-4">
                <label
                  htmlFor="wh-nama"
                  className="mb-1 block text-xs font-semibold"
                >
                  Nama Gudang *
                </label>
                <input
                  id="wh-nama"
                  required
                  value={whForm.name}
                  onChange={(e) =>
                    setWhForm({ ...whForm, name: e.target.value })
                  }
                  placeholder="Gudang Cabang Bandung"
                  className="input-field"
                />
              </div>
              <div className="md:col-span-4">
                <label
                  htmlFor="wh-alamat"
                  className="mb-1 block text-xs font-semibold"
                >
                  Alamat
                </label>
                <input
                  id="wh-alamat"
                  value={whForm.address}
                  onChange={(e) =>
                    setWhForm({ ...whForm, address: e.target.value })
                  }
                  placeholder="Jl. Soekarno-Hatta, Bandung"
                  className="input-field"
                />
              </div>
              <div className="flex items-end md:col-span-2">
                <button type="submit" className="btn-primary w-full">
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                  Tambah
                </button>
              </div>
            </form>
          ) : null}

          <div className="card-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold">
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Nama Gudang</th>
                    <th className="px-4 py-3">Alamat</th>
                    <th className="px-4 py-3">Status</th>
                    {isAdmin ? <th className="px-4 py-3 text-right">Aksi</th> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9D9D2]">
                  {(data?.warehouses || []).map((w) => (
                    <tr key={w.id}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold">
                        {w.code}
                      </td>
                      <td className="px-4 py-3 font-medium">{w.name}</td>
                      <td className="px-4 py-3 text-xs text-[#4A5568]">
                        {w.address || "-"}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {w.isActive ? "Aktif" : "Nonaktif"}
                      </td>
                      {isAdmin ? (
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              patchEntity({
                                entity: "warehouse",
                                id: w.id,
                                isActive: !w.isActive,
                              })
                            }
                            className="btn-secondary px-3 text-xs"
                          >
                            {w.isActive ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : tab === "kategori" ? (
        <div className="space-y-4">
          {isAdmin ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                postEntity(
                  { entity: "category", name: catName },
                  "Kategori baru ditambahkan.",
                  () => setCatName("")
                );
              }}
              className="card-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <label
                  htmlFor="kat-nama"
                  className="mb-1 block text-xs font-semibold"
                >
                  Nama Kategori Baru *
                </label>
                <input
                  id="kat-nama"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Contoh: Perlengkapan Keamanan"
                  className="input-field"
                />
              </div>
              <button type="submit" className="btn-primary">
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                Tambah Kategori
              </button>
            </form>
          ) : null}

          <div className="card-panel overflow-hidden">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold">
                  <th className="px-4 py-3">Nama Kategori</th>
                  {isAdmin ? <th className="px-4 py-3 text-right">Aksi</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9D9D2]">
                {(data?.categories || []).map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-medium">{c.name}</td>
                    {isAdmin ? (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteEntity("category", c.id)}
                          aria-label={`Hapus kategori ${c.name}`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] border border-[#D9D9D2] text-[#8A1F17] hover:bg-[#FBE3E0]"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === "satuan" ? (
        <div className="space-y-4">
          {isAdmin ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                postEntity(
                  { entity: "unit", ...unitForm },
                  "Satuan baru ditambahkan.",
                  () => setUnitForm({ name: "", symbol: "" })
                );
              }}
              className="card-panel grid gap-3 p-4 sm:grid-cols-12"
            >
              <div className="sm:col-span-5">
                <label
                  htmlFor="sat-nama"
                  className="mb-1 block text-xs font-semibold"
                >
                  Nama Satuan *
                </label>
                <input
                  id="sat-nama"
                  required
                  value={unitForm.name}
                  onChange={(e) =>
                    setUnitForm({ ...unitForm, name: e.target.value })
                  }
                  placeholder="Contoh: Lusin"
                  className="input-field"
                />
              </div>
              <div className="sm:col-span-4">
                <label
                  htmlFor="sat-simbol"
                  className="mb-1 block text-xs font-semibold"
                >
                  Singkatan / Simbol *
                </label>
                <input
                  id="sat-simbol"
                  required
                  value={unitForm.symbol}
                  onChange={(e) =>
                    setUnitForm({ ...unitForm, symbol: e.target.value })
                  }
                  placeholder="lsn"
                  className="input-field font-mono"
                />
              </div>
              <div className="flex items-end sm:col-span-3">
                <button type="submit" className="btn-primary w-full">
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                  Tambah Satuan
                </button>
              </div>
            </form>
          ) : null}

          <div className="card-panel overflow-hidden">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold">
                  <th className="px-4 py-3">Nama Satuan</th>
                  <th className="px-4 py-3">Simbol</th>
                  {isAdmin ? <th className="px-4 py-3 text-right">Aksi</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9D9D2]">
                {(data?.units || []).map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium">{u.name}</td>
                    <td className="px-4 py-3 font-mono text-xs">{u.symbol}</td>
                    {isAdmin ? (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteEntity("unit", u.id)}
                          aria-label={`Hapus satuan ${u.name}`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] border border-[#D9D9D2] text-[#8A1F17] hover:bg-[#FBE3E0]"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {isAdmin ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                postEntity(
                  { entity: "user", ...userForm },
                  "Pengguna baru berhasil dibuat.",
                  () =>
                    setUserForm({
                      name: "",
                      email: "",
                      password: "",
                      role: "STAFF_GUDANG",
                    })
                );
              }}
              className="card-panel grid gap-3 p-4 md:grid-cols-12"
            >
              <div className="md:col-span-3">
                <label
                  htmlFor="usr-nama"
                  className="mb-1 block text-xs font-semibold"
                >
                  Nama Lengkap *
                </label>
                <input
                  id="usr-nama"
                  required
                  value={userForm.name}
                  onChange={(e) =>
                    setUserForm({ ...userForm, name: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div className="md:col-span-3">
                <label
                  htmlFor="usr-email"
                  className="mb-1 block text-xs font-semibold"
                >
                  Email *
                </label>
                <input
                  id="usr-email"
                  type="email"
                  required
                  value={userForm.email}
                  onChange={(e) =>
                    setUserForm({ ...userForm, email: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div className="md:col-span-2">
                <label
                  htmlFor="usr-pass"
                  className="mb-1 block text-xs font-semibold"
                >
                  Kata Sandi *
                </label>
                <input
                  id="usr-pass"
                  type="password"
                  minLength={6}
                  required
                  value={userForm.password}
                  onChange={(e) =>
                    setUserForm({ ...userForm, password: e.target.value })
                  }
                  className="input-field"
                />
              </div>
              <div className="md:col-span-2">
                <label
                  htmlFor="usr-role"
                  className="mb-1 block text-xs font-semibold"
                >
                  Peran *
                </label>
                <select
                  id="usr-role"
                  value={userForm.role}
                  onChange={(e) =>
                    setUserForm({
                      ...userForm,
                      role: e.target.value as UserRole,
                    })
                  }
                  className="input-field"
                >
                  <option value="ADMIN">Admin</option>
                  <option value="STAFF_GUDANG">Staf Gudang</option>
                  <option value="VIEWER">Viewer</option>
                </select>
              </div>
              <div className="flex items-end md:col-span-2">
                <button type="submit" className="btn-primary w-full">
                  Tambah Akun
                </button>
              </div>
            </form>
          ) : null}

          <div className="card-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold">
                    <th className="px-4 py-3">Nama</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Peran</th>
                    <th className="px-4 py-3">Status</th>
                    {isAdmin ? <th className="px-4 py-3 text-right">Aksi</th> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9D9D2]">
                  {(data?.users || []).map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3 font-medium">{u.name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[#4A5568]">
                        {u.email}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {ROLE_LABELS[u.role]}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {u.isActive ? "Aktif" : "Nonaktif"}
                      </td>
                      {isAdmin ? (
                        <td className="px-4 py-3 text-right">
                          {u.id === data?.currentUserId ? (
                            <span className="text-xs text-[#4A5568]">
                              Akun saat ini
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                patchEntity({
                                  entity: "user",
                                  id: u.id,
                                  isActive: !u.isActive,
                                })
                              }
                              className="btn-secondary px-3 text-xs"
                            >
                              {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
