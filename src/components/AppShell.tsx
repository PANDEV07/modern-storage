"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Warehouse,
  ArrowLeftRight,
  Truck,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Boxes,
  Database,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import type { DbInfo } from "@/db";

interface AppShellProps {
  user: SessionUser;
  dbInfo: DbInfo;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/", label: "Dasbor", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventaris & SKU", icon: Package },
  { href: "/warehouses", label: "Gudang", icon: Warehouse },
  { href: "/movements", label: "Pergerakan Stok", icon: ArrowLeftRight },
  { href: "/suppliers", label: "Supplier & PO", icon: Truck },
  { href: "/reports", label: "Laporan & Ekspor", icon: BarChart3 },
  { href: "/settings", label: "Tim & Pengaturan", icon: Settings },
];

export function AppShell({ user, dbInfo, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const activeNav =
    NAV_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
    ) || NAV_ITEMS[0];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-300">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-white"
          onClick={() => setMobileOpen(false)}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-500/30">
            <Boxes className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">
              ModernStorage
            </div>
            <div className="text-[11px] font-medium text-slate-400">
              Sistem Gudang Retail
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigasi */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <div className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
          Operasional
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-100"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive
                    ? "text-white"
                    : "text-slate-500 group-hover:text-slate-300"
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Status Database */}
      <div className="mx-3 mb-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
          <Database className="h-3.5 w-3.5 text-emerald-400" />
          <span className="truncate">{dbInfo.label}</span>
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full ${
              dbInfo.persistent ? "bg-emerald-400" : "bg-amber-400"
            }`}
          />
          <span>
            {dbInfo.persistent
              ? "SQLite Permanen"
              : "Mode Demo (Siap Turso)"}
          </span>
        </div>
      </div>

      {/* Footer Pengguna */}
      <div className="border-t border-slate-800/80 p-3">
        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-900/60 px-3 py-2.5">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-white">
              {user.name}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              {user.role === "admin" ? (
                <ShieldCheck className="h-3.5 w-3.5 text-indigo-400" />
              ) : (
                <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
              )}
              <span>
                {user.role === "admin" ? "Administrator" : "Staf Gudang"}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title="Keluar"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-rose-400 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar Desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-800 lg:block">
        {sidebarContent}
      </aside>

      {/* Overlay Sidebar Mobile */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-50 w-72 max-w-[85vw]">{sidebarContent}</div>
        </div>
      ) : null}

      {/* Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-slate-900 sm:text-lg">
                {activeNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium sm:inline-flex ${
                user.role === "admin"
                  ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20"
                  : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
              }`}
            >
              {user.role === "admin" ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <UserCheck className="h-3.5 w-3.5" />
              )}
              {user.role === "admin" ? "Administrator" : "Staf Gudang"}
            </span>
            <Link
              href="/movements?new=1"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 sm:text-sm"
            >
              <ArrowLeftRight className="h-4 w-4" />
              <span className="hidden sm:inline">Catat Pergerakan</span>
              <span className="sm:hidden">Catat</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
