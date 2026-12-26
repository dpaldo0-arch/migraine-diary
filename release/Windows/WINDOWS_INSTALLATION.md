# Windows Packaging Status & Instructions — Migraine Diary v1.0.0

## Build Status on This Environment
A native Windows `.exe` / `.msi` installer (`MigraineDiary-Setup.exe`) was **not** generated because this automated build environment is **Linux x86_64** without Windows cross-compilation toolchains (`mingw-w64`, `NSIS`, `wine`, or Windows WebView2 SDK).

Per project honesty rules, no fake installer file is included.

## Immediate Free Windows Installation (Recommended)
Migraine Diary is already built as a production-ready **Progressive Web App (PWA)** in `release/Web/`.
On Windows 10 or 11:
1. Serve `release/Web/` over `https://` or `http://localhost` (e.g., `npx serve release/Web`).
2. Open the URL in **Microsoft Edge** or **Google Chrome**.
3. Click the **Install** icon in the address bar (or Menu → **Apps** → **Install this site as an app**).
4. Migraine Diary installs to your Start Menu / Desktop, launches in its own standalone window, retains all data in local IndexedDB, and works offline.

## Optional: Building a Native Windows `.exe` Installer on a Windows PC
If you want a standalone native Windows installer using **Tauri** (Rust + WebView2):
1. On a Windows 10/11 PC, install Node.js 22+, Rust (`rustup`), and Visual Studio Build Tools (C++ workload).
2. Inside the project source directory, run:
   ```powershell
   npm install
   npm install -D @tauri-apps/cli
   npx tauri init --app-name "Migraine Diary" --window-title "Migraine Diary" --frontend-dist "../dist" --dev-url "http://localhost:5173"
   npm run build
   npx tauri build
   ```
3. The resulting installer (`Migraine Diary_1.0.0_x64-setup.exe`) will be created in `src-tauri/target/release/bundle/nsis/`.
