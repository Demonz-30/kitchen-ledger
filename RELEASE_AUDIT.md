# Kitchen Ledger Release Audit

**Audit date:** 2026-12-25
**Current version:** 2.0.1 (Android version code 3)
**Package:** `com.demonzdev.kitchenledger`

## Local release result

- Production web build: passed (`npm run build`).
- Capacitor Android sync: passed.
- Signed release APK: built successfully with JDK 21 and Gradle 8.14.3.
- APK metadata: package `com.demonzdev.kitchenledger`, version `2.0.1`, version code `3`, min SDK 24, target SDK 36.
- APK signature verification: passed. The public certificate fingerprint is recorded in `release-assets/SIGNATURE-VERIFICATION.txt`.
- Release archive and SHA-256 sums: created in ignored `release-assets/`.
- Android device installation: not performed; no device/emulator check is recorded here.
- Automated test suite: not run in this preparation pass.

## CI/CD and deployment state

- `.github/workflows/android.yml` builds and uploads a debug APK for branch pushes, pull requests, and manual runs.
- `.github/workflows/release.yml` builds a signed APK and 90-day artifact for matching version tags. Tag pushes do not create GitHub Releases.
- Public publication requires a manual workflow dispatch with `publish_public_release=true`; no automatic tag publication occurs. The single explicit dispatch is the publication gate.
- Repository visibility was not changed. No commit, tag, push, Actions run, or release publication was performed.
- Existing remote: `origin` (`https://github.com/Demonz-30/kitchen-ledger.git`).

## Final artifact and Git review

- APK signature verification passed; package, version `2.0.1`, and version code `3` match `package.json` and Android Gradle metadata.
- Both entries in `release-assets/SHA256SUMS` match their files. The ZIP has exactly five expected entries; its embedded APK matches the separately verified APK.
- The signing keystore is outside the repository. Its ACL is limited to the current user, local Administrators, and SYSTEM. No tracked keystore, signing-properties file, or secret-pattern filename was found. `release-assets/` is ignored.
- Secret/private-key pattern scan of changed text files found zero matches.
- `.gitignore` covers env files, Android build/cache outputs, keystores, local signing properties, generated release files, and the unrelated screenshot.
- Nothing is staged. The worktree has 69 modified tracked files and 43 untracked files, including broad product changes present before this verification. Review the complete manifest below in VS Code; do not stage blindly.
- VS Code checklist: inspect Source Control diffs; stage only approved files; exclude `.p12`, `.jks`, `.keystore`, local Gradle properties, ignored `release-assets/`, and unintended files; then commit and push using the existing `origin` remote/authentication. No such actions were taken here.

## Safe-to-commit candidates and exclusions

The worktree manifest below records all 112 current changes. The separate `Kitchen-Ledger-Release/Verification/COMMIT-CONTENTS.txt` lists the proposed commit paths after the exclusions below. Keep all excluded files in the worktree; exclusion only keeps them out of this commit.

Exclude from this commit:

- `.github/scripts/configure-release-secrets.ps1` — unused GitHub CLI helper; secrets are documented for repository Settings UI entry.
- `FULL_PRODUCT_AUDIT.md` — contains developer contact details and is a broad audit artifact, not release input.
- `public/branding/kitchen-ledger-icon.png.png` and `public/branding/kitchen-ledger-logo.png.png` — byte-identical, unreferenced duplicate images.
- `public/branding/kitchen-ledger-intro.mp4.mp4` — unreferenced older intro video; the app uses the alpha MP4/WebM pair.
- `undefinedsupport-current.png` — unreferenced screenshot, not an app asset.

Maintainer confirmed the public support contacts in `src/pages/FeedbackPage.tsx`; keep it in the proposed commit with the related product pages. `release-assets/`, Android outputs, Gradle caches, and local signing properties are ignored and are not commit candidates.

## Remaining deployment steps

1. Review and approve the exact commit manifest, then approve its source push.
2. Create `Demonz-30/kitchen-ledger-downloads` and approve the documentation-only repository seed push.
3. Configure the four Android signing secrets, `PUBLIC_DISTRIBUTION_TOKEN`, and `PUBLIC_DISTRIBUTION_REPOSITORY` after separate approval.
4. Approve tag `v2.0.1`; tag push builds an artifact only.
5. Approve and manually dispatch public publication with `publish_public_release=true`. No second account or reviewer is required.

No public destination is configured. Do not change repository visibility.

### Current worktree file manifest

```text
.github/RELEASE_SETUP.md
.github/scripts/configure-release-secrets.ps1
.github/workflows/android.yml
.github/workflows/release.yml
.gitignore
android/app/build.gradle
android/app/src/main/AndroidManifest.xml
android/app/src/main/res/drawable/ic_launcher_background.xml
android/app/src/main/res/drawable/splash.png
android/app/src/main/res/drawable-land-hdpi/splash.png
android/app/src/main/res/drawable-land-mdpi/splash.png
android/app/src/main/res/drawable-land-xhdpi/splash.png
android/app/src/main/res/drawable-land-xxhdpi/splash.png
android/app/src/main/res/drawable-land-xxxhdpi/splash.png
android/app/src/main/res/drawable-port-hdpi/splash.png
android/app/src/main/res/drawable-port-mdpi/splash.png
android/app/src/main/res/drawable-port-xhdpi/splash.png
android/app/src/main/res/drawable-port-xxhdpi/splash.png
android/app/src/main/res/drawable-port-xxxhdpi/splash.png
android/app/src/main/res/drawable-v24/ic_launcher_foreground.xml
android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml
android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml
android/app/src/main/res/mipmap-hdpi/ic_launcher.png
android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png
android/app/src/main/res/mipmap-mdpi/ic_launcher.png
android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png
android/app/src/main/res/mipmap-xhdpi/ic_launcher.png
android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png
android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png
android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png
android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png
android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png
android/app/src/main/res/values/ic_launcher_background.xml
android/app/src/main/res/values/styles.xml
CHANGELOG.md
FULL_PRODUCT_AUDIT.md
index.html
package.json
package-lock.json
public/branding/kitchen-ledger-app-icon.png
public/branding/kitchen-ledger-apple-touch-icon.png
public/branding/kitchen-ledger-favicon-16.png
public/branding/kitchen-ledger-favicon-32.png
public/branding/kitchen-ledger-icon.png.png
public/branding/kitchen-ledger-icon-192.png
public/branding/kitchen-ledger-icon-512.png
public/branding/kitchen-ledger-intro.mp4.mp4
public/branding/kitchen-ledger-intro-alpha.mp4
public/branding/kitchen-ledger-intro-alpha.webm
public/branding/kitchen-ledger-logo.png.png
public/branding/kitchen-ledger-logo-light.png
public/branding/kitchen-ledger-logo-transparent.png
public/branding/kitchen-ledger-symbol-transparent.png
public/favicon.svg
public/manifest.webmanifest
README.md
RELEASE_AUDIT.md
RELEASE_NOTES.md
RELEASE_REPORT.md
scripts/build-release-pdfs.mjs
scripts/build-user-guide-pdf.mjs
SECURITY.md
src/__tests__/app.integration.test.tsx
src/__tests__/branding.theme.test.ts
src/__tests__/hardening.regressions.test.ts
src/__tests__/hardening.test.tsx
src/__tests__/qa.e2e.test.tsx
src/__tests__/startup.choreography.test.tsx
src/App.tsx
src/components/AuthGate.tsx
src/components/StartupIntro.tsx
src/components/ui/AnimatedCounter.tsx
src/components/ui/CommandPalette.tsx
src/components/ui/NotificationsPopover.tsx
src/context/AppContext.tsx
src/db/migrations.ts
src/db/repository.ts
src/db/storage.ts
src/i18n/index.ts
src/pages/AboutPage.tsx
src/pages/DashboardPage.tsx
src/pages/FeedbackPage.tsx
src/pages/FinancePage.tsx
src/pages/InventoryPage.tsx
src/pages/MenuPage.tsx
src/pages/PrivacyPage.tsx
src/pages/ProcurementPage.tsx
src/pages/ReportsPage.tsx
src/pages/SafetyPage.tsx
src/pages/SettingsPage.tsx
src/pages/SupportPage.tsx
src/pages/TeamPage.tsx
src/pages/TermsPage.tsx
src/services/appearance.ts
src/services/auth.ts
src/services/export.ts
src/services/finance.ts
src/services/images.ts
src/services/receipts.ts
src/services/sound.ts
src/services/units.ts
src/styles/theme.css
src/types/index.ts
src/version.ts
tsconfig.app.json
USER_GUIDE.md
vitest.config.ts
```
