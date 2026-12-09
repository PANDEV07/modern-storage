# Sistem Manajemen Stok — PT Nusantara Niaga Logistik

Aplikasi web **Sistem Manajemen Stok** (inventaris & gudang) berbahasa Indonesia yang dirancang dengan tampilan polos, padat informasi, dan fungsional menggunakan **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Auth.js**, **Drizzle ORM (SQLite / Turso libSQL)**, **TanStack Table**, **React Hook Form**, dan **Zod**.

## Fitur Utama (8 Modul)

1. **Ringkasan (`/`)**: Pemilih gudang, aksi cepat Barang Keluar & Barang Masuk, 4 kartu angka (Jumlah SKU, Nilai Persediaan Rp, Stok Menipis, Stok Habis), tabel *Perlu dipesan ulang* (tombol *Buat pesanan*), dan 10 *Pergerakan terakhir*.
2. **Data Barang (`/barang`)**: Tabel TanStack dengan pencarian nama/SKU, filter kategori & gudang, sorting & pagination server-side, **Import massal dari Excel (`.xlsx` / `.csv`) lengkap dengan template & pratinjau validasi**, ekspor Excel (`.xlsx`) & CSV, serta CRUD barang dengan React Hook Form + Zod.
3. **Barang Masuk (`/barang-masuk`)**: Transaksi penerimaan multi-baris, pilih gudang & pemasok, nomor dokumen, tanggal, catatan; menambah stok secara transaksional.
4. **Barang Keluar (`/barang-keluar`)**: Transaksi pengeluaran multi-baris dengan alasan (*Penjualan*, *Pemakaian*, *Rusak*, *Retur*); menolak otomatis dan rollback penuh jika stok tidak mencukupi.
5. **Stok Opname (`/stok-opname`)**: Pilih gudang, input hitungan fisik per barang, tampil selisih otomatis, tombol *Terapkan penyesuaian* membuat transaksi koreksi (`ADJUSTMENT`).
6. **Pemasok (`/pemasok`)**: CRUD daftar pemasok (nama, kontak, telepon, alamat).
7. **Laporan (`/laporan`)**: Laporan mutasi stok per periode, rekap nilai persediaan, dan barang *slow-moving* (tanpa keluar 30 hari terakhir) lengkap dengan filter tanggal & ekspor CSV.
8. **Pengaturan (`/pengaturan`)**: Kelola gudang, kategori, satuan, dan pengguna (`ADMIN`, `STAFF_GUDANG`, `VIEWER`).

## Aturan Bisnis & Integritas Data

- **Transaksional**: Stok tidak pernah diubah langsung; seluruh perubahan stok dilakukan melalui `StockMovement` (`IN`, `OUT`, `ADJUSTMENT`) di dalam satu transaksi database.
- **Anti Stok Negatif**: Pengeluaran barang melebihi saldo gudang selalu ditolak secara atomik.
- **Audit Trail Permanen**: Transaksi yang tersimpan tidak dapat diedit/dihapus; koreksi dilakukan lewat transaksi baru atau Stok Opname dengan pencatatan petugas & waktu (`dd/mm/yyyy HH:mm WIB`, zona waktu `Asia/Jakarta`).
- **Status Stok**: `Habis` (`qty = 0`), `Menipis` (`qty <= stok minimum`), `Aman` (`qty > stok minimum`).

## Akun Pengujian (Seed Data)

Database otomatis terisi data awal (2 gudang, 5 kategori, 6 satuan, 5 pemasok, 30 barang realistis, 60 transaksi, dan 3 akun):

| Peran | Email | Kata Sandi | Hak Akses |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `admin@gudang.id` | `admin123` | Akses penuh semua modul & Pengaturan |
| **STAFF_GUDANG** | `staf@gudang.id` | `staf123` | Transaksi Barang Masuk, Keluar, & Stok Opname |
| **VIEWER** | `viewer@gudang.id` | `viewer123` | Hanya melihat data & laporan |

## Setup Lokal

```bash
npm install
cp .env.example .env.local
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Database SQLite lokal otomatis dibuat dan di-seed pada `./data/modern-storage.db`.

## Menjalankan Tes Logika Stok

```bash
npm test
```

Mencakup pengujian atomik untuk Barang Masuk, Barang Keluar, penolakan & rollback saat stok tidak cukup, Stok Opname + selisih, serta penentuan status stok.

## Deploy ke Vercel

Aplikasi sudah siap di-deploy ke Vercel. Secara bawaan di Vercel aplikasi langsung berjalan dalam mode demo (`/tmp/modern-storage-v2.db`). Untuk persistensi cloud SQLite permanen:

1. Buat database di [Turso](https://turso.tech) (atau pasang integrasi `tursocloud` dari Vercel Marketplace).
2. Tambahkan Environment Variables di Vercel Project Settings:
   - `TURSO_DATABASE_URL`
   - `TURSO_AUTH_TOKEN`
   - `AUTH_SECRET` (string acak minimal 32 karakter)
3. Deploy ulang — tabel dan seed otomatis diinisialisasi pada request pertama.
