"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  createColumnHelper,
} from "@tanstack/react-table";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpDown, Download, Plus, Pencil, Trash2, Upload } from "lucide-react";
import { z } from "zod";
import { StatusBadge } from "@/components/StatusBadge";
import { Modal } from "@/components/Modal";
import { ImportExcelModal } from "@/components/ImportExcelModal";
import { formatNumber, formatRupiah, type StockStatus } from "@/lib/format";
import { productSchema } from "@/lib/validators";
import type { UserRole } from "@/db/schema";

interface ProductRow {
  id: number;
  sku: string;
  name: string;
  categoryId: number;
  categoryName: string;
  unitId: number;
  unitName: string;
  unitSymbol: string;
  rackLocation: string;
  minStock: number;
  buyPrice: number;
  sellPrice: number;
  isActive: boolean;
  qty: number;
  status: StockStatus;
}

interface OptionItem {
  id: number;
  name: string;
  symbol?: string;
  code?: string;
}

type ProductFormValues = z.input<typeof productSchema>;

const columnHelper = createColumnHelper<ProductRow>();

export default function DataBarangPage() {
  const [items, setItems] = useState<ProductRow[]>([]);
  const [role, setRole] = useState<UserRole>("VIEWER");
  const [categories, setCategories] = useState<OptionItem[]>([]);
  const [units, setUnits] = useState<OptionItem[]>([]);
  const [warehouses, setWarehouses] = useState<OptionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Server-side filter/sort/pagination state
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [warehouseId, setWarehouseId] = useState("all");
  const [sortBy, setSortBy] = useState("sku");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // CRUD Modal & Import Excel Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importNotice, setImportNotice] = useState("");
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [submitError, setSubmitError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      sku: "",
      name: "",
      categoryId: 1,
      unitId: 1,
      rackLocation: "A-01",
      minStock: 10,
      buyPrice: 0,
      sellPrice: 0,
      isActive: true,
    },
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        search: search.trim(),
        categoryId,
        warehouseId,
        sortBy,
        sortDir,
        page: String(page),
        pageSize: String(pageSize),
      });
      const res = await fetch(`/api/barang?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      setItems(json.items || []);
      setTotal(json.total || 0);
      setTotalPages(json.totalPages || 1);
      setCategories(json.categories || []);
      setUnits(json.units || []);
      setWarehouses(json.warehouses || []);
      if (json.role) setRole(json.role);
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, warehouseId, sortBy, sortDir, page]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadData();
    }, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  const toggleSort = useCallback(
    (col: string) => {
      setPage(1);
      if (sortBy === col) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortBy(col);
        setSortDir("asc");
      }
    },
    [sortBy]
  );

  const openCreate = () => {
    setEditing(null);
    setSubmitError("");
    reset({
      sku: "",
      name: "",
      categoryId: categories[0]?.id || 1,
      unitId: units[0]?.id || 1,
      rackLocation: "A-01",
      minStock: 10,
      buyPrice: 0,
      sellPrice: 0,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = useCallback(
    (row: ProductRow) => {
      setEditing(row);
      setSubmitError("");
      reset({
        sku: row.sku,
        name: row.name,
        categoryId: row.categoryId,
        unitId: row.unitId,
        rackLocation: row.rackLocation,
        minStock: row.minStock,
        buyPrice: row.buyPrice,
        sellPrice: row.sellPrice,
        isActive: row.isActive,
      });
      setModalOpen(true);
    },
    [reset]
  );

  const handleDelete = useCallback(
    async (row: ProductRow) => {
      if (
        !confirm(
          `Hapus barang ${row.sku} (${row.name})? Riwayat mutasi terkait barang ini juga akan terhapus.`
        )
      ) {
        return;
      }
      const res = await fetch(`/api/barang/${row.id}`, { method: "DELETE" });
      if (!res.ok) {
        const j = await res.json();
        alert(j.error || "Gagal menghapus barang");
        return;
      }
      await loadData();
    },
    [loadData]
  );

  const onSubmitForm = async (values: ProductFormValues) => {
    setSubmitError("");
    const url = editing ? `/api/barang/${editing.id}` : "/api/barang";
    const method = editing ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const json = await res.json();
    if (!res.ok) {
      setSubmitError(json.error || "Gagal menyimpan data barang");
      return;
    }
    setModalOpen(false);
    await loadData();
  };

  const columns = useMemo(
    () => [
      columnHelper.accessor("sku", {
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort("sku")}
            className="inline-flex items-center gap-1 font-semibold text-[#1D2430]"
          >
            Kode SKU
            <ArrowUpDown className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        ),
        cell: (info) => (
          <span className="font-mono text-xs font-semibold text-[#1D2430]">
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor("name", {
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort("name")}
            className="inline-flex items-center gap-1 font-semibold text-[#1D2430]"
          >
            Nama Barang
            <ArrowUpDown className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        ),
        cell: (info) => (
          <div>
            <div className="font-medium text-[#1D2430]">{info.getValue()}</div>
            {!info.row.original.isActive ? (
              <span className="text-xs font-semibold text-[#8A1F17]">
                Nonaktif
              </span>
            ) : null}
          </div>
        ),
      }),
      columnHelper.accessor("categoryName", {
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort("categoryName")}
            className="inline-flex items-center gap-1 font-semibold text-[#1D2430]"
          >
            Kategori
            <ArrowUpDown className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        ),
        cell: (info) => (
          <span className="text-xs text-[#4A5568]">{info.getValue()}</span>
        ),
      }),
      columnHelper.accessor("rackLocation", {
        header: "Lokasi Rak",
        cell: (info) => (
          <span className="font-mono text-xs text-[#1D2430]">
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor("qty", {
        header: () => (
          <div className="text-right">
            <button
              type="button"
              onClick={() => toggleSort("qty")}
              className="inline-flex items-center gap-1 font-semibold text-[#1D2430]"
            >
              Stok
              <ArrowUpDown className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        ),
        cell: (info) => (
          <div className="text-right tabular-nums">
            <div className="font-semibold text-[#1D2430]">
              {formatNumber(info.getValue())} {info.row.original.unitSymbol}
            </div>
            <div className="text-xs text-[#4A5568]">
              Min: {formatNumber(info.row.original.minStock)}
            </div>
          </div>
        ),
      }),
      columnHelper.accessor("buyPrice", {
        header: () => (
          <div className="text-right">
            <button
              type="button"
              onClick={() => toggleSort("buyPrice")}
              className="inline-flex items-center gap-1 font-semibold text-[#1D2430]"
            >
              Harga Beli
              <ArrowUpDown className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        ),
        cell: (info) => (
          <div className="text-right text-xs whitespace-nowrap tabular-nums text-[#1D2430]">
            {formatRupiah(info.getValue())}
          </div>
        ),
      }),
      columnHelper.accessor("sellPrice", {
        header: () => (
          <div className="text-right">
            <button
              type="button"
              onClick={() => toggleSort("sellPrice")}
              className="inline-flex items-center gap-1 font-semibold text-[#1D2430]"
            >
              Harga Jual
              <ArrowUpDown className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        ),
        cell: (info) => (
          <div className="text-right text-xs whitespace-nowrap tabular-nums text-[#1D2430]">
            {formatRupiah(info.getValue())}
          </div>
        ),
      }),
      columnHelper.accessor("status", {
        header: "Status",
        cell: (info) => <StatusBadge status={info.getValue()} />,
      }),
      ...(role === "ADMIN"
        ? [
            columnHelper.display({
              id: "actions",
              header: () => <div className="text-right">Aksi</div>,
              cell: (info) => (
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(info.row.original)}
                    aria-label={`Ubah ${info.row.original.sku}`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] border border-[#D9D9D2] bg-white text-[#1D2430] hover:bg-[#F0F0EB]"
                  >
                    <Pencil className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(info.row.original)}
                    aria-label={`Hapus ${info.row.original.sku}`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] border border-[#D9D9D2] bg-white text-[#8A1F17] hover:bg-[#FBE3E0]"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              ),
            }),
          ]
        : []),
    ],
    [role, toggleSort, openEdit, handleDelete]
  );

  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    pageCount: totalPages,
  });

  const exportCsvUrl = `/api/barang?format=csv&search=${encodeURIComponent(
    search.trim()
  )}&categoryId=${categoryId}&warehouseId=${warehouseId}&sortBy=${sortBy}&sortDir=${sortDir}`;

  const exportXlsxUrl = `/api/barang?format=xlsx&search=${encodeURIComponent(
    search.trim()
  )}&categoryId=${categoryId}&warehouseId=${warehouseId}&sortBy=${sortBy}&sortDir=${sortDir}`;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#D9D9D2] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1D2430]">Data Barang</h1>
          <p className="mt-1 text-sm text-[#4A5568]">
            Katalog master SKU, lokasi rak, harga beli/jual, dan pemantauan stok.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={exportXlsxUrl} className="btn-secondary">
            <Download className="h-4 w-4" strokeWidth={1.75} />
            Ekspor Excel
          </a>
          <a href={exportCsvUrl} className="btn-secondary">
            <Download className="h-4 w-4" strokeWidth={1.75} />
            Ekspor CSV
          </a>
          {role === "ADMIN" ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setImportNotice("");
                  setImportOpen(true);
                }}
                className="btn-secondary"
              >
                <Upload className="h-4 w-4" strokeWidth={1.75} />
                Import Excel
              </button>
              <button type="button" onClick={openCreate} className="btn-primary">
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                Tambah Barang
              </button>
            </>
          ) : null}
        </div>
      </div>

      {importNotice ? (
        <div
          role="status"
          className="rounded-[4px] border border-[#1E5E3A] bg-[#E3F1E8] px-4 py-3 text-sm font-medium text-[#1E5E3A]"
        >
          {importNotice}
        </div>
      ) : null}

      {/* Filter & Pencarian */}
      <div className="card-panel grid gap-3 p-4 md:grid-cols-12">
        <div className="md:col-span-5">
          <label
            htmlFor="cari-barang"
            className="mb-1 block text-xs font-semibold text-[#1D2430]"
          >
            Cari Nama Barang atau Kode SKU
          </label>
          <input
            id="cari-barang"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Ketik nama barang, SKU, atau rak..."
            className="input-field"
          />
        </div>

        <div className="md:col-span-3">
          <label
            htmlFor="filter-kategori"
            className="mb-1 block text-xs font-semibold text-[#1D2430]"
          >
            Kategori
          </label>
          <select
            id="filter-kategori"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className="input-field"
          >
            <option value="all">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-4">
          <label
            htmlFor="filter-gudang"
            className="mb-1 block text-xs font-semibold text-[#1D2430]"
          >
            Gudang
          </label>
          <select
            id="filter-gudang"
            value={warehouseId}
            onChange={(e) => {
              setWarehouseId(e.target.value);
              setPage(1);
            }}
            className="input-field"
          >
            <option value="all">Semua Gudang (Total)</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.code} — {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabel TanStack */}
      <div className="card-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr
                  key={hg.id}
                  className="border-b border-[#D9D9D2] bg-[#F0F0EB] text-xs font-semibold text-[#1D2430]"
                >
                  {hg.headers.map((header) => (
                    <th key={header.id} className="px-4 py-3 whitespace-nowrap">
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-[#D9D9D2]">
              {loading && items.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="px-4 py-8 text-center text-[#4A5568]"
                  >
                    Memuat data barang...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="px-4 py-8 text-center text-[#4A5568]"
                  >
                    Tidak ada barang yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F5F5F2]/60">
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Server-Side */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-[#D9D9D2] bg-[#F0F0EB]/60 px-4 py-3 sm:flex-row">
          <div className="text-xs text-[#4A5568] tabular-nums">
            Menampilkan <strong>{items.length}</strong> dari{" "}
            <strong>{formatNumber(total)}</strong> barang — Halaman{" "}
            <strong>{page}</strong> dari <strong>{totalPages}</strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary min-h-[44px] px-3 text-xs"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary min-h-[44px] px-3 text-xs"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      {/* Modal Tambah / Ubah Barang (React Hook Form + Zod) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Ubah Barang — ${editing.sku}` : "Tambah Barang Baru"}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit(onSubmitForm)} className="space-y-4">
          {submitError ? (
            <div
              role="alert"
              className="rounded-[4px] border border-[#8A1F17] bg-[#FBE3E0] px-3 py-2 text-sm text-[#8A1F17]"
            >
              {submitError}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="form-sku"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Kode SKU *
              </label>
              <input
                id="form-sku"
                {...register("sku")}
                className="input-field font-mono uppercase"
                placeholder="ELK-010"
              />
              {errors.sku ? (
                <p className="mt-1 text-xs text-[#8A1F17]">
                  {errors.sku.message}
                </p>
              ) : null}
            </div>
            <div>
              <label
                htmlFor="form-rak"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Lokasi Rak *
              </label>
              <input
                id="form-rak"
                {...register("rackLocation")}
                className="input-field font-mono uppercase"
                placeholder="A-01"
              />
              {errors.rackLocation ? (
                <p className="mt-1 text-xs text-[#8A1F17]">
                  {errors.rackLocation.message}
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <label
              htmlFor="form-nama"
              className="mb-1 block text-xs font-semibold text-[#1D2430]"
            >
              Nama Barang *
            </label>
            <input
              id="form-nama"
              {...register("name")}
              className="input-field"
              placeholder="Contoh: Kertas HVS A4 80gsm (1 Rim)"
            />
            {errors.name ? (
              <p className="mt-1 text-xs text-[#8A1F17]">
                {errors.name.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="form-kat"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Kategori *
              </label>
              <select
                id="form-kat"
                {...register("categoryId")}
                className="input-field"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="form-satuan"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Satuan *
              </label>
              <select
                id="form-satuan"
                {...register("unitId")}
                className="input-field"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="form-min"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Stok Minimum *
              </label>
              <input
                id="form-min"
                type="number"
                min={0}
                {...register("minStock")}
                className="input-field tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="form-beli"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Harga Beli (Rp) *
              </label>
              <input
                id="form-beli"
                type="number"
                min={0}
                step={500}
                {...register("buyPrice")}
                className="input-field tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="form-jual"
                className="mb-1 block text-xs font-semibold text-[#1D2430]"
              >
                Harga Jual (Rp) *
              </label>
              <input
                id="form-jual"
                type="number"
                min={0}
                step={500}
                {...register("sellPrice")}
                className="input-field tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              id="form-aktif"
              type="checkbox"
              {...register("isActive")}
              className="h-5 w-5 rounded-[4px] border border-[#D9D9D2]"
            />
            <label
              htmlFor="form-aktif"
              className="text-sm font-medium text-[#1D2430]"
            >
              Status barang aktif
            </label>
          </div>

          <p className="rounded-[4px] border border-[#D9D9D2] bg-[#F5F5F2] px-3 py-2 text-xs text-[#4A5568]">
            Catatan: Jumlah stok tidak diubah dari form ini. Penambahan atau
            pengurangan stok wajib melalui menu <strong>Barang Masuk</strong>,{" "}
            <strong>Barang Keluar</strong>, atau <strong>Stok Opname</strong>.
          </p>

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
              {isSubmitting ? "Menyimpan..." : "Simpan Barang"}
            </button>
          </div>
        </form>
      </Modal>
      <ImportExcelModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={async (msg) => {
          setImportNotice(msg);
          setPage(1);
          await loadData();
        }}
      />
    </div>
  );
}
