# Kitchen Ledger 2.0.6

**Package:** `com.demonzdev.kitchenledger`
**Android version code:** `8`
**Minimum Android API:** `24`
**Target Android API:** `36`

Kitchen Ledger is an offline-first kitchen operations app. This release adds responsive mobile settings/about/feedback layouts, Android back navigation, semantic light-mode tokens, and localized authentication/settings/about/feedback UI while preserving the existing splash and feature set.

This release restores the original animated splash on Android WebView capability-reporting variants while preserving the no-blank-frame startup guard. Release date, APK size, checksum, and signing certificate details are supplied with the built APK verification assets.

## Known limitations

- The application stores data locally on each device. Cloud synchronization is not implemented; move data between devices with the built-in backup and restore workflow.
- No Android emulator or physical device is attached in the current environment, so device installation and hands-on Android UI checks cannot be claimed.
- Installing an APK downloaded outside Google Play requires the user to allow installation from the chosen source in Android settings. Only install APKs from a source you trust and verify the published checksum.
