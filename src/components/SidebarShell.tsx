"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutGrid,
  Package,
  ArrowDownToLine,
  ArrowUpFromLine,
  ClipboardCheck,
  Truck,
  FileBarChart2,
  Settings,
  LogOut,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";

interface SidebarShellProps {
  user: SessionUser;
  children: React.ReactNode;
}

const MENU_ITEMS = [
  { href: "/", label: "Ringkasan", icon: LayoutGrid },
  { href: "/barang", label: "Data Barang", icon: Package },
  { href: "/barang-masuk", label: "Barang Masuk", icon: ArrowDownToLine },
  { href: "/barang-keluar", label: "Barang Keluar", icon: ArrowUpFromLine },
  { href: "/stok-opname", label: "Stok Opname", icon: ClipboardCheck },
  { href: "/pemasok", label: "Pemasok", icon: Truck },
  { href: "/laporan", label: "Laporan", icon: FileBarChart2 },
  { href: "/pengaturan", label: "Pengaturan", icon: Settings },
];

const ROLE_LABELS: Record<SessionUser["role"], string> = {
  ADMIN: "Admin",
  STAFF_GUDANG: "Staf Gudang",
  VIEWER: "Viewer",
};

export function SidebarShell({ user, children }: SidebarShellProps) {
  const pathname = usePathname();

  function isActivePath(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="min-h-screen bg-[#F5F5F2] text-[#1D2430] lg:flex">
      {/* Sidebar Kiri Desktop (232px) */}
      <aside
        aria-label="Navigasi utama"
        className="hidden w-[232px] shrink-0 flex-col justify-between bg-[#1D2430] text-[#D5DAE1] lg:fixed lg:inset-y-0 lg:left-0 lg:flex"
      >
        <div>
          <div className="border-b border-[#2F394A] px-5 py-5">
            <div className="text-sm font-bold tracking-tight text-white">
              PT Nusantara Niaga
            </div>
            <div className="mt-0.5 text-xs font-medium text-[#B0B8C4]">
              Manajemen Stok
            </div>
          </div>

          <nav className="space-y-1 px-3 py-4">
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActivePath(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-h-[44px] items-center gap-3 rounded-[4px] px-3 text-sm font-medium ${
                    active
                      ? "bg-[#F5F5F2] font-semibold text-[#1D2430]"
                      : "text-[#D5DAE1] hover:bg-[#2A3343] hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#2F394A] p-4">
          <div className="text-sm font-semibold text-white">{user.name}</div>
          <div className="mt-0.5 text-xs text-[#B0B8C4]">
            Peran: {ROLE_LABELS[user.role]}
          </div>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[4px] border border-[#4B5668] px-3 text-xs font-semibold text-[#D5DAE1] hover:bg-[#2A3343] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
            Keluar
          </button>
        </div>
      </aside>

      {/* Baris Menu Atas Responsif (Layar Kecil < lg) */}
      <header className="bg-[#1D2430] text-[#D5DAE1] lg:hidden">
        <div className="flex items-center justify-between border-b border-[#2F394A] px-4 py-3">
          <div>
            <div className="text-sm font-bold text-white">PT Nusantara Niaga</div>
            <div className="text-xs text-[#B0B8C4]">
              Manajemen Stok — {user.name} ({ROLE_LABELS[user.role]})
            </div>
          </div>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[4px] border border-[#4B5668] px-3 text-xs font-semibold text-[#D5DAE1]"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
            Keluar
          </button>
        </div>
        <nav
          aria-label="Navigasi seluler"
          className="flex gap-1 overflow-x-auto px-3 py-2"
        >
          {MENU_ITEMS.map((item) => {
            const active = isActivePath(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex min-h-[44px] shrink-0 items-center rounded-[4px] px-3 text-xs font-semibold whitespace-nowrap ${
                  active
                    ? "bg-[#F5F5F2] text-[#1D2430]"
                    : "text-[#D5DAE1] hover:bg-[#2A3343]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Area Konten Utama: padding 28px 32px di desktop */}
      <main className="min-w-0 flex-1 px-4 py-5 lg:ml-[232px] lg:px-8 lg:py-7">
        <div className="mx-auto max-w-[1280px]">{children}</div>
      </main>
    </div>
  );
}
