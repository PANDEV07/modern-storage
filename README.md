# ModernStorage — Retail Warehouse & Inventory Management System

ModernStorage is a full-stack retail warehouse management web application built with **Next.js (App Router)**, **Tailwind CSS v4**, **Drizzle ORM**, and **SQLite / Turso (libSQL)**, designed for deployment on **Vercel**.

## Key Features

- **Executive Dashboard**: Real-time stock unit totals, cost & retail valuation, 10-day inbound/outbound flow chart, multi-warehouse capacity utilization, and replenishment alerts with one-click quick restock.
- **Inventory & SKU Catalog**: Searchable and filterable retail catalog with SKU/barcode tracking, aisle/bin locations, multi-warehouse stock distribution, margin indicators, CRUD modals (Admin), and CSV export.
- **Multi-Warehouse Management**: Monitor facility occupancy, storage zones, site managers, maintenance status, and bin-level stock manifests per warehouse.
- **Stock Movements Ledger**: Atomic recording of **Inbound** (receiving), **Outbound** (store dispatch), **Transfer** (inter-warehouse rebalance), and **Adjustment** (cycle count +/-) transactions with full audit history.
- **Suppliers & Purchase Orders**: Vendor directory with lead-time tracking and PO lifecycle (`Pending` → `In Transit` → `Received`, which automatically increments warehouse stock and records an inbound receipt).
- **Role-Based Access Control (RBAC)**: Signed HTTP-only cookie sessions with **Admin** and **Warehouse Staff** roles plus one-click demo sign-in.

## Demo Credentials

- **Administrator**: `admin@modernstorage.io` / `admin123`
- **Warehouse Staff**: `staff@modernstorage.io` / `staff123`

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). A local SQLite database is automatically created and seeded at `./data/modern-storage.db`.

## Deploying to Vercel with Permanent SQLite (Turso libSQL)

Out of the box on Vercel, the app runs seamlessly in demo mode using `/tmp/modern-storage.db` with automatic seeding. For permanent cloud SQLite persistence in production:

1. Create a free database at [Turso](https://turso.tech) (or install via Vercel Marketplace: `vercel integration add tursocloud`).
2. Add the following Environment Variables in your Vercel Project Settings:
   - `TURSO_DATABASE_URL` (e.g. `libsql://your-db.turso.io`)
   - `TURSO_AUTH_TOKEN`
   - `AUTH_SECRET` (any long random string)
3. Redeploy — tables and initial seed data initialize automatically on first request.
