"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@gudang.id");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function doLogin(loginEmail: string, loginPassword: string) {
    setError("");
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email: loginEmail,
        password: loginPassword,
        redirect: false,
      });

      if (!res || res.error) {
        setError("Email atau kata sandi tidak sesuai, atau akun nonaktif.");
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Terjadi gangguan koneksi saat proses masuk.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    doLogin(email, password);
  }

  function fillAndLogin(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    doLogin(demoEmail, demoPassword);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F5F2] px-4 py-10 text-[#1D2430]">
      <div className="w-full max-w-md">
        <div className="mb-6 border-l-4 border-[#1F5F8B] pl-4">
          <div className="text-xs font-semibold tracking-wide text-[#4A5568] uppercase">
            PT Nusantara Niaga Logistik
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[#1D2430]">
            Sistem Manajemen Stok
          </h1>
          <p className="mt-1 text-sm text-[#4A5568]">
            Masuk dengan akun operasional gudang Anda.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="card-panel space-y-4 p-6"
          noValidate
        >
          {error ? (
            <div
              role="alert"
              className="rounded-[4px] border border-[#8A1F17] bg-[#FBE3E0] px-3 py-2.5 text-sm font-medium text-[#8A1F17]"
            >
              {error}
            </div>
          ) : null}

          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-sm font-semibold text-[#1D2430]"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              placeholder="admin@gudang.id"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-sm font-semibold text-[#1D2430]"
            >
              Kata Sandi
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
              placeholder="Masukkan kata sandi"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full"
          >
            {loading ? "Memverifikasi..." : "Masuk"}
          </button>
        </form>

        <div className="card-panel mt-4 p-4">
          <div className="text-xs font-semibold text-[#1D2430]">
            Akses Cepat Akun Pengujian
          </div>
          <p className="mt-1 text-xs text-[#4A5568]">
            Pilih salah satu peran untuk masuk langsung:
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => fillAndLogin("admin@gudang.id", "admin123")}
              className="btn-secondary px-2 text-xs"
            >
              Admin
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => fillAndLogin("staf@gudang.id", "staf123")}
              className="btn-secondary px-2 text-xs"
            >
              Staf Gudang
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => fillAndLogin("viewer@gudang.id", "viewer123")}
              className="btn-secondary px-2 text-xs"
            >
              Viewer
            </button>
          </div>
          <div className="mt-3 space-y-1 border-t border-[#D9D9D2] pt-3 font-mono text-[11px] text-[#4A5568]">
            <div>Admin : admin@gudang.id / admin123</div>
            <div>Staf  : staf@gudang.id / staf123</div>
            <div>Viewer: viewer@gudang.id / viewer123</div>
          </div>
        </div>
      </div>
    </div>
  );
}
