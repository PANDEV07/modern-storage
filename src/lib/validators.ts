import { z } from "zod";

export const productSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, "Kode SKU minimal 2 karakter")
    .max(40, "Kode SKU maksimal 40 karakter"),
  name: z
    .string()
    .trim()
    .min(2, "Nama barang minimal 2 karakter")
    .max(160, "Nama barang maksimal 160 karakter"),
  categoryId: z.coerce.number().int().positive("Kategori wajib dipilih"),
  unitId: z.coerce.number().int().positive("Satuan wajib dipilih"),
  rackLocation: z
    .string()
    .trim()
    .min(1, "Lokasi rak wajib diisi")
    .max(30, "Lokasi rak maksimal 30 karakter"),
  minStock: z.coerce
    .number()
    .int()
    .min(0, "Stok minimum tidak boleh negatif"),
  buyPrice: z.coerce
    .number()
    .int()
    .min(0, "Harga beli tidak boleh negatif"),
  sellPrice: z.coerce
    .number()
    .int()
    .min(0, "Harga jual tidak boleh negatif"),
  isActive: z.boolean().default(true),
});

export const stockInSchema = z.object({
  warehouseId: z.coerce.number().int().positive("Gudang wajib dipilih"),
  supplierId: z.coerce.number().int().positive("Pemasok wajib dipilih"),
  referenceNo: z.string().trim().min(2, "Nomor dokumen wajib diisi").max(60),
  date: z.string().trim().min(8, "Tanggal transaksi wajib diisi"),
  notes: z.string().trim().max(300).optional().default(""),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive("Barang wajib dipilih"),
        qty: z.coerce.number().int().positive("Jumlah harus lebih dari 0"),
      })
    )
    .min(1, "Minimal 1 baris barang wajib diisi"),
});

export const OUT_REASONS = [
  "Penjualan",
  "Pemakaian",
  "Rusak",
  "Retur",
] as const;

export const stockOutSchema = z.object({
  warehouseId: z.coerce.number().int().positive("Gudang wajib dipilih"),
  reason: z.enum(OUT_REASONS, {
    errorMap: () => ({ message: "Alasan pengeluaran wajib dipilih" }),
  }),
  referenceNo: z.string().trim().min(2, "Nomor dokumen wajib diisi").max(60),
  date: z.string().trim().min(8, "Tanggal transaksi wajib diisi"),
  notes: z.string().trim().max(300).optional().default(""),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive("Barang wajib dipilih"),
        qty: z.coerce.number().int().positive("Jumlah harus lebih dari 0"),
      })
    )
    .min(1, "Minimal 1 baris barang wajib diisi"),
});

export const stockOpnameSchema = z.object({
  warehouseId: z.coerce.number().int().positive("Gudang wajib dipilih"),
  notes: z.string().trim().max(300).optional().default(""),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive(),
        physicalQty: z.coerce
          .number()
          .int()
          .min(0, "Hitungan fisik tidak boleh negatif"),
      })
    )
    .min(1, "Minimal 1 barang untuk disesuaikan"),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Nama pemasok minimal 2 karakter").max(120),
  contactName: z.string().trim().min(2, "Nama kontak wajib diisi").max(80),
  phone: z.string().trim().min(5, "Nomor telepon wajib diisi").max(40),
  address: z.string().trim().max(250).optional().default(""),
});

export const warehouseSchema = z.object({
  code: z.string().trim().min(2, "Kode gudang minimal 2 karakter").max(20),
  name: z.string().trim().min(2, "Nama gudang minimal 2 karakter").max(120),
  address: z.string().trim().max(250).optional().default(""),
  isActive: z.boolean().default(true),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter").max(80),
});

export const unitSchema = z.object({
  name: z.string().trim().min(1, "Nama satuan wajib diisi").max(40),
  symbol: z.string().trim().min(1, "Singkatan satuan wajib diisi").max(15),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2, "Nama pengguna minimal 2 karakter").max(80),
  email: z.string().trim().email("Format email tidak valid"),
  password: z.string().min(6, "Kata sandi minimal 6 karakter").max(64),
  role: z.enum(["ADMIN", "STAFF_GUDANG", "VIEWER"]),
});
