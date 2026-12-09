"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Boxes,
  ShieldCheck,
  UserCheck,
  ArrowRight,
  Lock,
  Mail,
  Database,
  Warehouse,
  TrendingUp,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@modernstorage.io");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitLogin(loginEmail: string, loginPassword: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal masuk ke akun");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Terjadi gangguan jaringan saat masuk.");
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitLogin(email, password);
  }

  function handleDemoLogin(role: "admin" | "staff") {
    const demoEmail =
      role === "admin"
        ? "admin@modernstorage.io"
        : "staff@modernstorage.io";
    const demoPass = role === "admin" ? "admin123" : "staff123";
    setEmail(demoEmail);
    setPassword(demoPass);
    submitLogin(demoEmail, demoPass);
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Panel Kiri — Branding */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 shadow-lg shadow-indigo-500/30">
            <Boxes className="h-6 w-6 text-white" />
          </div>
          <div>
            <div className="text-lg font-bold tracking-tight">ModernStorage</div>
            <div className="text-xs text-slate-400">
              Manajemen Gudang & Inventaris Retail
            </div>
          </div>
        </div>

        <div className="relative max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            <Database className="h-3.5 w-3.5" />
            Didukung SQLite / Turso libSQL & Tailwind CSS
          </div>
          <h1 className="text-4xl leading-tight font-bold tracking-tight text-white">
            Kontrol stok presisi untuk seluruh jaringan gudang retail Anda.
          </h1>
          <p className="text-base leading-relaxed text-slate-400">
            Pantau kapasitas multi-gudang, kelola penerimaan Purchase Order,
            lakukan transfer barang antar-cabang, dan cegah kehabisan stok dari
            satu dasbor terpadu.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <Warehouse className="h-5 w-5 text-indigo-400" />
              <div className="mt-3 text-xl font-bold">Multi-Gudang</div>
              <div className="mt-1 text-xs text-slate-400">
                Pelacakan rak real-time, indikator kapasitas & transfer
                antar-gudang instan
              </div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <TrendingUp className="h-5 w-5 text-emerald-400" />
              <div className="mt-3 text-xl font-bold">Valuasi Real-Time</div>
              <div className="mt-1 text-xs text-slate-400">
                Peringatan batas stok menipis, penerimaan PO & ekspor laporan
                CSV
              </div>
            </div>
          </div>
        </div>

        <div className="relative text-xs text-slate-500">
          © {new Date().getFullYear()} ModernStorage WMS. Dirancang untuk rantai
          pasok retail modern.
        </div>
      </div>

      {/* Panel Kanan — Form Masuk */}
      <div className="flex flex-col items-center justify-center bg-slate-50 px-6 py-12 sm:px-12">
        <div className="w-full max-w-md space-y-8">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">
                ModernStorage
              </div>
              <div className="text-xs text-slate-500">Sistem Gudang Retail</div>
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Masuk ke Workspace
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Gunakan akun sesuai peran Anda atau coba langsung dengan akun demo
              di bawah ini.
            </p>
          </div>

          {/* Tombol Demo Cepat */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemoLogin("admin")}
              className="flex flex-col items-start rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-left transition-all hover:border-indigo-400 hover:bg-indigo-50 disabled:opacity-50"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                <ShieldCheck className="h-4 w-4" />
                Demo Admin
              </div>
              <div className="mt-1 text-[11px] text-slate-600">
                Akses penuh: kelola SKU, gudang & tim
              </div>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemoLogin("staff")}
              className="flex flex-col items-start rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-left transition-all hover:border-emerald-400 hover:bg-emerald-50 disabled:opacity-50"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <UserCheck className="h-4 w-4" />
                Demo Staf Gudang
              </div>
              <div className="mt-1 text-[11px] text-slate-600">
                Operasional: stok masuk, keluar & transfer
              </div>
            </button>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-slate-50 px-3 font-medium text-slate-400">
                Atau masuk dengan email
              </span>
            </div>
          </div>

          <form
            onSubmit={handleFormSubmit}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            {error ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
                {error}
              </div>
            ) : null}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Email Kerja
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pr-4 pl-10 text-sm text-slate-900 outline-none transition-all focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  placeholder="admin@modernstorage.io"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pr-4 pl-10 text-sm text-slate-900 outline-none transition-all focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-60"
            >
              {loading ? "Memproses..." : "Masuk"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-xs text-slate-500">
            <div className="font-semibold text-slate-700">Akun Demo</div>
            <div className="mt-1 space-y-0.5 font-mono text-[11px]">
              <div>Admin: admin@modernstorage.io / admin123</div>
              <div>Staf: staff@modernstorage.io / staff123</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
