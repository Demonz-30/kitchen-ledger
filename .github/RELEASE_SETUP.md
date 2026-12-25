# GitHub release setup

The source repository remains private. Public downloads go to the separate release-only repository `Demonz-30/kitchen-ledger-downloads`. Do not upload source code, credentials, or signing material there.

## Repository Actions secrets

Configure these four secrets in the private source repository under **Settings → Secrets and variables → Actions → Secrets**:

| Secret | Purpose |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64 content of the existing persistent release keystore |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Release key alias |
| `ANDROID_KEY_PASSWORD` | Release key password |

Never paste secret values into files, commands, logs, or chat. Do not regenerate or replace the existing keystore.

## Public distribution settings

In repository Actions variables, set `PUBLIC_DISTRIBUTION_REPOSITORY` to `Demonz-30/kitchen-ledger-downloads`.

Add repository Actions secret `PUBLIC_DISTRIBUTION_TOKEN` using a fine-grained token scoped only to that public repository with Contents read/write. The token is used only by the gated publication job. No second GitHub account or reviewer is required.

## Release sequence and manual publication gate

1. Keep the source repository private. The public destination contains only the APK, release metadata, checksums, verification report, release notes, and documentation PDFs/Markdown.
2. Update package version, Android `versionName`, and increasing `versionCode`; update release notes and changelog.
3. Push a matching `vX.Y.Z` tag. CI validates version metadata, runs checks, signs and verifies the APK, then uploads a 90-day Actions artifact. A tag push never publishes publicly.
4. For public publication, manually dispatch **Signed Android Release** against the tag and set `publish_public_release` to `true`. The default is false. The manual dispatch is the explicit publication approval; no other reviewer gate is configured.
5. The workflow checks the destination is public before attaching the APK, release ZIP, checksum manifest, signature report, metadata, and release notes.

The direct asset URL for version 2.0.1 is planned as `https://github.com/Demonz-30/kitchen-ledger-downloads/releases/latest/download/Kitchen-Ledger-v2.0.1.apk`. It becomes usable only after the repository and release exist.

## Public support contacts

The maintainer confirmed the app's public WhatsApp contact `+62 896 7521 0655` and email `demonzdev01@gmail.com`.
