# Android Installation & Permissions — Migraine Diary v1.0.0

## Installable APK Generated
- **File:** `release/Android/MigraineDiary.apk` (747 KB)
- **Package ID:** `org.migrainediary.app`
- **Version:** `1.0.0` (versionCode `1`)
- **Compatibility:** Android 7.0+ (`minSdkVersion 24`, `targetSdkVersion 35`)
- **Signing:** Verified with **APK Signature Scheme v2 & v3** (local self-signed PKCS12 keystore for direct sideloading; not published on Google Play).

## How It Was Built
Because Maven Central (`repo.maven.apache.org`) returned HTTP 429 rate-limit errors in the build environment, `MigraineDiary.apk` was compiled directly with the official Android SDK (`aapt2`, `javac`, `d8`, `zipalign`, `apksigner`, API 35) as a lean, zero-dependency native WebView shell serving all bundled production assets locally under `https://appassets.androidplatform.net/`. A full Capacitor Android project is also retained in `android/` for developers who wish to build with Android Studio/Gradle.

## How to Install on Android Phone or Tablet
1. Copy `release/Android/MigraineDiary.apk` onto your Android device (via USB cable, local transfer, or cloud drive).
2. Open your device's **Files** app and tap `MigraineDiary.apk`.
3. If Android asks, enable **Install unknown apps** for your file manager/browser.
4. Tap **Install**, then tap **Open**.
5. Migraine Diary launches independently with its own app icon and works 100% offline immediately.

## Permissions Required
**None!** `MigraineDiary.apk` requests **zero dangerous permissions** and does **not** even declare `android.permission.INTERNET`:
- No internet/network access (external URLs are blocked inside the WebView)
- No camera, microphone, contacts, SMS, call logs, or GPS location
- File exports (PDF, CSV, JSON backups) save directly to `Downloads/MigraineDiary/` via Android `MediaStore.Downloads` without requiring broad storage permissions on Android 10+.
- File imports (restoring a JSON backup) use Android's standard system file picker.

## Note on Physical Device Testing
No physical Android device or emulator is attached to this Linux build VM. Signature validity (`apksigner verify`), APK structure, manifest, icons, and bundled assets (`aapt2 dump badging`) were all verified directly.
