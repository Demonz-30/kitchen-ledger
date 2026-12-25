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

## Requirements

- Node.js 22 and npm (use the committed `package-lock.json`).
- For Android builds: JDK 21, Android SDK Platform 36, and Android build tools 36.0.0. The Gradle wrapper is included.
- For install testing: Android platform tools (`adb`) and an emulator or Android device. No device is included with the project.

## Development

```bash
npm ci
npm run dev
```

The Vite development server prints its local URL. The app uses device-local storage; development data in a browser is separate from Android app data.

## Verification and production build

```bash
npm run lint
npx tsc -b --noEmit
npm test
npm run build
npx cap sync android
```

Open `android/` in Android Studio or build a debug APK with `cd android && ./gradlew assembleDebug` (Windows: `gradlew.bat assembleDebug`). Debug APKs are for testing only.

## Android release build

The release build is signed. It reads credentials from either Gradle project properties or the private per-user file `%USERPROFILE%\.gradle\kitchen-ledger-release.properties`; the keystore itself must remain outside the repository. Never paste signing values into tracked files or terminal output. This repository currently declares app version `2.0.1`, Android version code `3`, min SDK `24`, and target SDK `36`.

Build and verify a local signed APK:

```powershell
npm ci
npm run build
npx cap sync android
Set-Location android
.\gradlew.bat :app:assembleRelease
```

The APK is written to `android/app/build/outputs/apk/release/app-release.apk`. The verified local package is in ignored `release-assets/`: APK, release ZIP, signature verification, metadata, notes, changelog, and SHA-256 sums. CI creates the same assets and verifies the APK signature and manifest metadata.

The private source repository has GitHub Actions workflows at `.github/workflows/`. `release.yml` validates the version, runs lint/type checks/tests, builds and signs the APK, verifies package/version/signature, and uploads a 90-day Actions artifact with the APK, archive, checksums, signature details, metadata, and release notes. A pushed `vX.Y.Z` tag builds the artifact only. Public publication requires manually dispatching the workflow on that tag and setting `publish_public_release` to `true`; the default is `false`.

For CI signed builds, configure `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` in the repository Settings UI under Actions secrets. Keep the keystore and passwords private.

For each release, update `package.json` `version`, Android `versionName`, and Android `versionCode` (the code must increase for every Android release). Update `RELEASE_NOTES.md` and `CHANGELOG.md`, commit those changes, then create and push the matching `vX.Y.Z` tag. The workflow rejects mismatched versions and non-increasing version codes. A tag push builds assets only. A public release requires a separate manual workflow dispatch with `publish_public_release=true`.

Public APK distribution uses a separate public repository; this source repository stays private. Configure repository variable `PUBLIC_DISTRIBUTION_REPOSITORY` and repository secret `PUBLIC_DISTRIBUTION_TOKEN`; scope the token only to the public release repository. No destination is configured in GitHub yet. See [.github/RELEASE_SETUP.md](.github/RELEASE_SETUP.md) for setup details. The in-app public support contacts are WhatsApp `+62 896 7521 0655` and `demonzdev01@gmail.com`.

## Installing a downloaded APK

Download the APK and its matching `SHA256SUMS` from the same trusted release. Verify the SHA-256 value, then open the APK on Android and allow installation from that source if Android asks. Review the source's trust before enabling that setting. To install with a connected test device, use `adb install -r <apk-path>`.

## Troubleshooting

- **Signing credentials missing:** Confirm the private user properties file or all four GitHub Actions secrets exist. Do not put credentials in Git.
- **APK update rejected:** Android requires an update to use the same package ID and signing key; reinstalling may remove local app data.
- **Blank or stale Android screen:** Rebuild the web app, run `npx cap sync android`, and rebuild the APK.
- **Data is missing on another device:** Cloud sync is not implemented. Export a backup from Settings and restore it on the other device.
- **Camera or image access fails:** Check the Android permission prompt and device settings. Manual item entry remains available.

See [USER_GUIDE.md](USER_GUIDE.md) for app workflows, [RELEASE_NOTES.md](RELEASE_NOTES.md) for the current release candidate, and [SECURITY.md](SECURITY.md) for security guidance.
