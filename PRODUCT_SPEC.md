# Kitchen Ledger — Product Specification

**App Name:** Kitchen Ledger (`com.demonzdev.kitchenledger`)  
**Current Version:** `2.0.1` (Android `versionCode` `3`)  
**Target Platform:** Android (Capacitor 8) & Web (React 19 + Vite 8)  
**Primary Language:** Indonesian (`id-ID`, IDR currency)  
**Mode:** Offline-first, single-user device-local storage

---

## 1. Product Overview

Kitchen Ledger is an offline financial ledger designed for managing kitchen operational funds ("Pengelola Dapur"). It tracks funds received from a sponsor/ustadz, itemized kitchen shopping expenses by meal period, personal out-of-pocket advances ("Talangan pribadi") with partial/full reimbursement tracking, receipt photo attachments, and exportable financial reports (PDF & Excel).

---

## 2. Core Data Model

### Transaction (`Tx`)
- **`id`**: Unique base-36 timestamp + random string.
- **`type`**: `'income' | 'expense' | 'reimbursement'` (UI currently creates `income` and `expense`).
- **`date`**: `YYYY-MM-DD` string.
- **`amount`**: Integer Rupiah (full IDR units, no hidden multiplier).
- **`note`**: Free-text notes.
- **Income fields:** `source` (donor/source name).
- **Expense fields:**
  - `store`: Merchant/market name (e.g., *Pasar Wage*).
  - `meal`: `'Makan Pagi' | 'Makan Siang' | 'Makan Sore' | 'Umum'`.
  - `category`: Expense category (e.g., *Sayur*).
  - `items`: Array of `{ name, qty, unit, price }` where `price` is line-item total (`pricing: 'total'`). Supports decimal/fractional quantities (e.g., `0,5`, `1/2`) and units (`pcs`, `kg`, `gram`, `liter`, `pack`).
  - `extra`: Additional fees/costs added to item sum.
  - `funding`: `'Ustadz' | 'Pribadi' | 'Gabungan'`.
  - `personalAmount`: Amount fronted with personal funds (`0` for `Ustadz`, `total` for `Pribadi`, `0 < x < total` for `Gabungan`).
  - `reimbursed` / `reimbursedAmount` / `reimbursementDate` / `reimbursements[]`: Tracks cumulative and itemized partial reimbursements (`{ id, transactionId, date, amount, note }`).
  - `photo` / `photos[]`: Receipt image references (`native:receipts/{txId}-{index}.{ext}` or base64 fallback).

---

## 3. Implemented Features & Navigation

### Navigation (Sidebar / Mobile Drawer)
1. **Dashboard**:
   - **Balance Card (`Saldo saat ini`)**: `Total Income - Total Expense` with status indicator (`Saldo aman` / `Saldo negatif`).
   - **7 KPI Cards**: Total Uang Masuk, Total Pengeluaran, Pengeluaran Hari Ini, Sisa uang ustadz (`income - expense + personal`), Talangan pribadi, Belum diganti, Sudah diganti.
   - **Quick Actions**: Add Income, Add Expense, View History.
   - **Recent Activity**: Latest 4 transactions.
2. **Transaksi**:
   - Full transaction history sorted newest-first.
   - Search bar, transaction type filter (`Semua`, `income`, `expense`), and meal-time filter.
   - Responsive layout: table on desktop (`>560px`), card list on mobile (`<=560px`).
   - Actions: View Detail, Edit, Delete (with confirmation).
3. **Pemasukan**:
   - Filtered view of income transactions with quick-add button.
4. **Tambah Belanja** (Quick Modal Trigger):
   - Opens `FormModal` directly in `expense` mode.
5. **Talangan**:
   - Dedicated personal-advance management view with summary cards (Total, Unpaid, Paid).
   - Lists all expenses with `personalAmount > 0`, showing status (`Belum Diganti`, `Diganti Sebagian`, `Sudah Diganti`), reimbursement history, and `Tambah penggantian` action.
6. **Laporan**:
   - Summary metrics + breakdown by meal period (`Makan Pagi`, `Makan Siang`, `Makan Sore`, `Umum`).
   - **Excel Export (`.xlsx`)**: 6 sheets (`Ringkasan`, `Pemasukan`, `Pengeluaran`, `Rincian Barang`, `Talangan`, `Riwayat Penggantian`).
   - **PDF Export**: Period selector (`Semua`, `Harian`, `Mingguan`, `Bulanan`, `Rentang` custom dates). Generates A4 landscape receipt-style pages with item tables, funding split, and embedded receipt photos. Saves to browser download on web or Android `Downloads` via `PdfSaverPlugin`.
7. **Backup & Restore / Pengaturan**:
   - **Backup**: Generates `kitchen-ledger-backup.zip` containing `manifest.json` (`schemaVersion: 3`), `transactions.json`, and `photos/`.
   - **Restore**: Imports `.zip` or `.json` backup, snapshots current data to `localStorage['kitchen-ledger-pre-restore']`, and restores receipt files to Capacitor `Filesystem`.

---

## 4. Platform & Non-Functional Requirements

- **Offline Capability**: Core ledger CRUD, local receipt storage, and exports work offline.
- **Responsive UI**: Dark-mode design (`#09090b` / `#101014` / `#8b5cf6` accent) adapting across desktop, tablet (`<=850px` drawer), and mobile (`<=560px` card layout + safe-area insets).
- **Android Integration**: Targets `com.demonzdev.kitchenledger`, requests `CAMERA` and `READ_MEDIA_IMAGES` permissions, and uses MediaStore for Downloads PDF output.
