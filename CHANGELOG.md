# Changelog

This changelog describes the current source tree. The repository has no release tags or verified public release history, so prior publication dates are not inferred.

## 2.0.6 - Responsive layouts and navigation
- Added dedicated mobile layouts for Settings, About, and Feedback without changing desktop layout.
- Added Android system and gesture back navigation through the previous app page.
- Added semantic light-mode foreground tokens and localized authentication, settings, about, and feedback UI.
- Preserved the existing MP4/WebM splash choreography; no accurate Lottie replacement is available in the project.

## 2.0.5 - Windows release pipeline correction
- Disabled Electron Builder's implicit tag publishing so GitHub Actions controls publication explicitly.
- Retained the Windows x64 NSIS installer and signed Android release workflow.

## 2.0.4 - Windows desktop distribution
- Added a native Electron desktop wrapper that runs the existing offline web application locally.
- Added a Windows x64 NSIS installer alongside the signed Android release.

## 2.0.3 - Splash regression fix
- Restored the animated splash retry path when Android WebView returns an empty `canPlayType` response.
- Added regression coverage for WebM-to-MP4 startup fallback without changing the approved scale, fade, zoom, or logo flight choreography.

## 2.0.2 - Android polish and performance
- Added a branded first-frame startup placeholder and video poster to remove WebView blank-frame flicker.
- Reworked the notification bell for a dedicated 44dp mobile touch target and viewport-safe popover.
- Added notification audio headroom with a dynamics compressor and memoized insight calculations.

## 2.0.1

- Added the current offline-first kitchen operations app with dashboard, inventory and batches, recipes, procurement, production, finance, food safety, team workflows, reports, and settings.
- Added Android packaging through Capacitor, including local PDF saving and branded launcher/splash assets.
- Added local backup and restore, English/Indonesian interface support, and configurable appearance settings.
- Added automated signed APK build preparation, signing verification, and SHA-256 artifact generation in this source snapshot.
