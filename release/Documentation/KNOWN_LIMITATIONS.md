# Known Limitations & Version Information — Migraine Diary v1.0.0

- **Version:** `1.0.0`
- **Build Date:** December 26, 2026
- **Database Schema Version:** `1`

## Disclosed Limitations
1. **Native Windows Installer (`.exe`):** Not built in this Linux x86_64 environment due to missing Windows cross-compilation/NSIS/WebView2 SDK toolchains. Use the installable PWA (`release/Web/`) on Windows Edge/Chrome immediately, or build with Tauri on a Windows PC using `release/Windows/WINDOWS_INSTALLATION.md`.
2. **Android APK Build Method & Signing:** Due to Maven Central HTTP 429 rate-limiting on the build host, Gradle/Capacitor dependency downloads could not complete. Instead, `release/Android/MigraineDiary.apk` was built directly with the official Android SDK (`aapt2`, `javac`, `d8`, `zipalign`, `apksigner`, API 35) as a lean, zero-permission native WebView APK bundling the complete offline production app. It is signed with a local self-signed keystore (APK Signature Scheme v2 & v3 verified) for direct sideloading, not Google Play publishing. The Capacitor project remains in `android/` for developers wishing to open it in Android Studio.
3. **Android Physical Device Testing:** No physical Android device or emulator is attached to this remote build VM; APK structure, signature (`apksigner verify`), manifest, icon densities, and assets (`aapt2 dump badging`) were verified, and the bundled web app passed full Chromium mobile (390×844) & offline E2E tests.
4. **Scheduled Background Reminders:** Web browsers/PWAs and the zero-permission WebView APK do not schedule OS alarm notifications when closed. Reminder toggles persist in Settings and honestly report platform support.
5. **Biometric Unlock:** Optional App PIN lock is implemented using salted PBKDF2-SHA256 verification. Native Android fingerprint/face biometric unlock is not wired in v1.0.0.
6. **Database-Level Encryption:** The App PIN restricts UI access inside the app; it does **not** encrypt raw IndexedDB storage on disk. Use the **AES-256-GCM** password-protected encrypted backup export for encrypted portable storage.
7. **HIPAA / Medical Advice:** Not HIPAA-certified; does not diagnose, prescribe, or predict VA disability ratings.
