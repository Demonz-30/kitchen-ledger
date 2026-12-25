# Kitchen Ledger — Codebase Audit Report

**Date:** 2026-12-25  
**Workspace:** `kitchen-ledger` (`com.demonzdev.kitchenledger`, Android `versionName` `2.0.1`, `versionCode` `3`)  
**Tooling Check:** `npm run lint` (0 errors, 7 warnings via `oxlint`); `npx tsc -b --noEmit` (0 errors).

---

## 1. Executive Summary

Kitchen Ledger is an offline-first Indonesian-language kitchen finance and reimbursement tracker built with React 19, TypeScript, Vite 8, and Capacitor 8 (Android). All application logic currently resides in a single minified file (`src/App.tsx`), backed by `localStorage` and Capacitor `Filesystem` for receipt images, plus a custom Android `PdfSaverPlugin` for saving PDFs to `Downloads`.

While the core user flows (income, itemized expenses, personal advances/reimbursements, ZIP backup/restore, Excel/PDF exports) are functional, the codebase carries significant structural technical debt, unused template artifacts, an unused SQLite dependency, and several subtle state/UX bugs.

---

## 2. Dependencies Audit (`package.json`)

### Production Dependencies
| Package | Version | Status / Usage |
|---|---|---|
| `react`, `react-dom` | `^19.2.8` | Core UI runtime |
| `lucide-react` | `^1.48.0` | Iconography |
| `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` | `^8.5.2` | Android native wrapper |
| `@capacitor/filesystem` | `^8.1.3` | Persists receipt images to `Directory.Data` (`receipts/`) |
| `@capacitor-community/sqlite` | `^8.1.1` | **Unused** — declared in `package.json`, never imported in `src/` |
| `jspdf` | `^4.2.1` | Client-side A4 landscape PDF generation |
| `xlsx` | `^0.18.5` | Multi-sheet `.xlsx` export |
| `jszip` | `^3.10.2` | `.zip` backup/restore with `manifest.json`, `transactions.json`, and `photos/` |

### Dev Dependencies
- `vite` (`^8.3.0`), `@vitejs/plugin-react` (`^6.1.1`), `typescript` (`~6.0.2`), `oxlint` (`^1.81.0`), `@types/react`, `@types/react-dom`, `@types/node`.
- **Note:** `npm audit` (via `npm ci`) reports 12 vulnerabilities (2 critical, 4 high, 6 moderate) and `uuid@7.0.3` deprecation warning in transitive dependencies.

---

## 3. Architecture & File Inventory

- **`src/App.tsx` (49,418 bytes, 127 lines):** Monolithic, mostly single-line minified source containing all types (`Meal`, `Item`, `Funding`, `Reimbursement`, `Tx`), currency/quantity helpers, receipt file helpers, `localStorage` persistence, PDF/Excel/ZIP exporters, and all 9 React components (`App`, `Dashboard`, `Stat`, `TransactionTable`, `DetailModal`, `FormModal`, `Reports`, `Loans`, `SettingsPage`).
- **`src/index.css` (15,554 bytes, 4 lines):** Minified dark-theme stylesheet with responsive breakpoints (`850px`, `560px`). Imports Google Fonts `Inter` over HTTPS (requires network on first load) and references `Manrope` (not imported).
- **`src/App.css` (184 lines) & `src/assets/*`:** Unused Vite starter template styles (`.counter`, `.hero`, `#next-steps`) and images (`hero.png`, `react.svg`, `vite.svg`), plus `public/icons.svg`.
- **Android Native (`android/`):**
  - `MainActivity.java` registers `PdfSaverPlugin`.
  - `PdfSaverPlugin.java` validates `%PDF` header, sanitizes filename, and writes to `MediaStore.Downloads` (Android Q+) or `Environment.DIRECTORY_DOWNLOADS` (pre-Q).
  - `AndroidManifest.xml` declares `CAMERA`, `READ_MEDIA_IMAGES`, `READ_EXTERNAL_STORAGE` (maxSdk 32), `WRITE_EXTERNAL_STORAGE` (maxSdk 28).
- **CI/CD (`.github/workflows/android.yml`):** Runs `npm ci`, `npm run lint`, `npm run build`, `npx cap sync android`, `./gradlew clean assembleDebug`, verifies APK metadata & packaged asset parity, and uploads `kitchen-ledger-v2.0.1-debug-apk`.

---

## 4. Database & Persistence Audit

- **No SQLite:** Despite `@capacitor-community/sqlite` being installed, no relational database is used.
- **Primary Store (`localStorage`):** Key `'kitchen-ledger-data'` stores a JSON array of `Tx` objects. A pre-restore snapshot is saved to `'kitchen-ledger-pre-restore'`.
- **Media Store (Capacitor `Filesystem`):** On mount (`App` `useEffect`) and on expense save/restore, `data:` URIs are written to `Directory.Data` as `receipts/{txId}-{index}.{ext}` and referenced as `native:receipts/...`. If `Filesystem.writeFile` fails, the raw base64 `data:` string is kept as fallback.
- **Schema Versioning:** `SCHEMA_VERSION = 3` is written to backup `manifest.json`, but not stored in `localStorage` or checked during `restore()`.

---

## 5. Technical Debt, Bugs & Risks

### High Priority
1. **Monolithic & Minified Source (`src/App.tsx`, `src/index.css`):** Single-line formatting makes code review, diffing, refactoring, and debugging difficult.
2. **Zero Automated Tests:** No unit or component tests exist in `src/` (only default `ExampleUnitTest.java` in Android).
3. **`FormModal` Stuck Saving State:** In `submit()`, `setSaving(true)` runs before `if(!t.amount||!date)return;`. If an income transaction has empty/zero `amount` or empty `date`, `saving` remains `true` and disables the submit button permanently until modal close.
4. **`localStorage` Quota & Synchronous I/O:** Storing all transactions synchronously in `localStorage` risks hitting the ~5–10 MB WebView limit (especially if any receipt falls back to base64).

### Medium Priority
5. **Oxlint Warnings (7 warnings):**
   - Impure `new Date()` calls during render in `Dashboard` and `FormModal` (`react/purity`).
   - Missing/complex `useEffect` dependencies in `App`, `DetailModal`, and `FormModal` (`react-hooks/exhaustive-deps`).
6. **Date Timezone Inconsistency:** `Dashboard` and `FormModal` use `new Date().toISOString().slice(0, 10)` (UTC), whereas `receiptExportPdf` uses local date components (`getFullYear`/`getMonth`/`getDate`). Around midnight in UTC+7, "today" differs between views and PDF exports.
7. **Search Matches Internal Metadata:** `Transaksi` search runs `JSON.stringify(x).toLowerCase().includes(query.toLowerCase())`, matching JSON keys, IDs, and `native:receipts/...` paths.
8. **Unused Dependency & Dead Code:**
   - `@capacitor-community/sqlite` is unused.
   - `exportPdfLegacy` (~45 lines in `src/App.tsx`) is dead code suppressed with `void exportPdfLegacy`.
   - `tx.type === 'reimbursement'` is in `Tx` type and `Transaksi` edit guard, but no UI creates standalone `reimbursement` transactions.
   - `src/App.css` and `src/assets/*` are leftover template files.

### Low Priority / UX Polish
9. **Non-Functional Header Notification Button:** `<button className="iconbtn"><Bell size={19}/></button>` has no `onClick` handler.
10. **Duplicate Sidebar Routes & Stale Copy:** `Backup & Restore` and `Pengaturan` render the same `<SettingsPage>` component; `SettingsPage` copy mentions "file JSON" even though `backup()` generates a `.zip` archive.
11. **HTML Title & Font Offline Availability:** `index.html` `<title>` is `kitchen-ledger`; `Inter` is loaded from `fonts.googleapis.com` rather than bundled locally.
12. **`FormModal` `qtyText` Desync:** Adding a new item row does not append to `qtyText`, causing fallback to `String(i.qty)` (dot decimal) until edited.
