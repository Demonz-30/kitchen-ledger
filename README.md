# Kitchen Ledger — Offline-First Kitchen Operations Platform

**Kitchen Ledger** (`com.demonzdev.kitchenledger`, v2.0.1) is an offline-first Kitchen Operations Management platform for restaurants, catering services, cafes, and commercial kitchens, built with **React 19**, **TypeScript**, **Vite 8**, and **Capacitor 8 (Android)**.

## Core Modules

- **Liquid Glass Design System & Appearance Studio**: Dark, Light, System, OLED Pure Black, and Scheduled themes; customizable accent colors, glass opacity, backdrop blur, layout density (`compact`, `comfortable`, `spacious`), font scaling, high contrast, and reduced motion.
- **Dashboard (Kitchen Pulse)**: Real-time operational health score, accurate net profit, cash balance, FIFO inventory valuation, low-stock/expiry/temperature alerts, today's production, and open tasks.
- **Inventory & FIFO**: Ingredient catalog, batch tracking, automatic FIFO consumption, stock movements log, expiry monitoring, physical stock opname, waste/adjustment logging, and barcode/SKU scanning.
- **Recipes & Digital Recipe Book**: Unit-converted ingredient costing (`kg`/`gram`, `liter`/`ml`/`tbsp`/`tsp`, `pcs`/`pack`), food cost %, gross margin, recommended menu pricing, allergen tags, and step-by-step recipe instructions.
- **Procurement**: Supplier directory, Purchase Orders (`draft`/`ordered`/`received` -> creates FIFO batches + optional cash outflow), and auto-generated shopping lists.
- **Production & Waste**: Production scheduling, automatic FIFO ingredient deduction on completion, leftover tracking, and waste logging.
- **Finance & Cash Flow**: Income, itemized expenses, budgets vs actuals, personal advance (`Talangan`) reimbursement tracking, receipt photo attachments, and accurate P&L without double-counting inventory purchases.
- **Food Safety**: Equipment temperature logs with safe-range validation, cleaning/sanitation logs, allergen matrix, and expiry alerts.
- **Team, RBAC & Checklists**: Local salted SHA-256 PIN authentication, 5 roles (`Owner`, `Manager`, `Head Chef`, `Purchaser`, `Kitchen Staff`), tasks, opening/closing/shift checklists, and audit logs.
- **Reports & Backup**: Multi-sheet Excel (`.xlsx`), A4 landscape PDF reports (`jsPDF` + Android `PdfSaverPlugin` MediaStore Downloads), and SHA-256 checksummed `.zip` backup/restore (with legacy v1–v3 `localStorage` migration).

## Persistence Architecture

- **Web**: Native `IndexedDB` (`kitchen_ledger_db`) with automatic one-time migration from legacy `localStorage['kitchen-ledger-data']`.
- **Android**: `@capacitor-community/sqlite` (`kitchen_ledger_sqlite`) with `IndexedDB` fallback and Capacitor `Filesystem` (`Directory.Data`) for receipt photos.

## Scripts

```bash
npm run dev      # Start Vite dev server (localhost:5173)
npm run lint     # Run Oxlint
npm run build    # Typecheck (tsc -b) and build production bundle
npm test         # Run Vitest unit, DB integrity, backup/restore, and UI tests
npx cap sync android
```
