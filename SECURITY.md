# Security Policy

## Reporting a vulnerability

Please report suspected security issues privately to the project maintainer before sharing exploit details publicly. Include the affected version, steps to reproduce, and impact. Do not include real kitchen, staff, or financial data in a report.

## Data and device security

Kitchen Ledger stores operational data locally. Protect the device, use a unique PIN, restrict access to app exports and backups, and keep an encrypted copy of backups in a location you control. A local PIN does not encrypt every operating-system backup or exported file.

## Release signing

- Never commit keystores, passwords, tokens, or generated signing properties.
- Keep the Android release keystore outside the repository and protect it with user-only filesystem permissions.
- Store CI signing material only in GitHub Actions Secrets. Limit any distribution token to the required public distribution repository and contents-write permission.
- Back up the keystore and its passwords securely. Losing the signing key can prevent updates from being accepted as updates to the same installed app.
- Verify the APK signature and SHA-256 checksum before distribution. Publish the checksum next to the exact APK it describes.

## Supported versions

The repository currently declares version `2.0.1`. A public support window has not been published.
