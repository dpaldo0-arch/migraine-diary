# Installation Guide — Migraine Diary v1.0.0

## Option 1: Install as a Progressive Web App (Windows, Android, Desktop & Mobile Browsers)
The production web build in `release/Web/` includes a full Web App Manifest and Workbox offline Service Worker (`sw.js`).

> Note: Service Workers and browser installation require serving `release/Web/` over `https://` or `http://localhost` (not double-clicking `index.html` via `file://`). Any free static host (GitHub Pages, Cloudflare Pages, Netlify, etc.) or a local static server works.

### Windows (Microsoft Edge or Google Chrome)
1. Open the hosted or local `http://localhost` URL of Migraine Diary in Edge or Chrome.
2. Click the **Install Migraine Diary** icon in the address bar (or open the browser menu `...` → **Apps** → **Install this site as an app**).
3. Click **Install**.
4. Migraine Diary now launches independently in its own window from the Start Menu/Desktop and works fully offline after first load.

### Android (Google Chrome)
1. Open the Migraine Diary URL in Chrome.
2. Tap the **⋮** menu → **Add to Home screen** / **Install app**.
3. Tap **Install**.
4. Launch from your Home Screen like a normal app — works offline.

## Option 2: Install Android APK (`release/Android/MigraineDiary.apk`)
1. Copy `MigraineDiary.apk` to your Android smartphone or tablet (USB, file transfer, or Drive).
2. Tap `MigraineDiary.apk` on the device.
3. If prompted, allow your file manager/browser to **Install unknown apps**.
4. Tap **Install**, then **Open**.
5. Note: This APK is signed with a standard debug keystore for direct sideload installation (not published on Google Play).

## Required Android Permissions
See `release/Android/ANDROID_INSTALLATION.md` for details. Migraine Diary requests minimal standard permissions and does **not** access your contacts, camera, microphone, SMS, call logs, or GPS location.
