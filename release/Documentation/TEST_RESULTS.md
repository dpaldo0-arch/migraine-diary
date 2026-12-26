# Automated & Visual Testing Results — Migraine Diary v1.0.0

## 1. TypeScript & Production Build
- `tsc -b` + `vite build`: **PASSED** (0 errors, 787ms)
- PWA Service Worker: **Generated** (`dist/sw.js`, 25 precached entries, 1,581.21 KiB)

## 2. Vitest Unit & Integration Tests (`npm test`)
- **Result:** 3 test files passed, **20 / 20 tests passed** (1.31s)
- `src/test/calculations.test.ts` (14 tests):
  - Default & custom severity thresholds and manual overrides
  - Leap year detection (2024, 2026, 2000, 1900)
  - Midnight boundary crossing and exact 00:00 end handling
  - Non-overlapping interval merging for migraine hours
  - Month and year boundary allocation
  - Multiple attacks on one date vs. unique migraine days
  - Confirmed migraine-free days vs. unrecorded days (attacks override free flags)
  - Missing pain/duration excluded from averages
  - Annual averages computed from individual records (not averaged monthly averages)
  - Medication effectiveness (missing relief never counted as success)
  - Time-of-day/day-of-week distributions and CSV export
- `src/test/database.test.ts` (4 tests):
  - Save, edit, duplicate-save prevention (`clientRequestId`), distinct same-day attacks, delete
  - Draft persistence and strict Demo DB vs. Real DB isolation (**regression test added after visual QA caught `getAppLock()` handle mutation bug!**)
  - Backup validation, duplicate preview, merge/replace restore, and integrity check
  - PBKDF2-SHA256 PIN hashing/verification and AES-256-GCM encrypted backup round-trip
- `src/test/pdfReport.test.ts` (2 tests):
  - Full 12-month Annual Medical Summary PDF generation (>= 14 pages, exact title, required footer)
  - Monthly PDF report generation with calendar and remarks

## 3. Playwright End-to-End & Visual QA (Chromium)
- Empty real diary startup check: **PASSED**
- Full Entry Form save + **Save & Add Another** automatic reset + multiple attacks same date: **PASSED**
- Reload persistence in IndexedDB: **PASSED**
- Quick Log fast entry mode: **PASSED**
- Start/End Attack Timer live banner: **PASSED**
- Demo Mode isolation across theme changes (`extra-dim`, `dark`, `light`): **PASSED** (fixed DB handle bug discovered during screenshot review)
- Exit Demo Mode preserves exact real entries: **PASSED**
- Desktop (1280×860) and Mobile (390×844) layouts verified visually: **PASSED**
- Offline reload after Service Worker registration (`setOffline(true)`): **PASSED**
- Console errors: `0` • Page errors: `0`

## 4. Generated Sample Reports Inspected
- `release/Reports/Sample_Migraine_Diary_Annual_Report_2026.pdf`: **20 pages, 384,915 bytes**
- `release/Reports/Sample_Migraine_Diary_April_2026.pdf`: **2 pages, 33,290 bytes** — visually inspected page-by-page (crisp calendar, symbols, legend, KPIs, medication summary, diary table, running header, disclaimer footer, zero clipping/truncation)
- `release/Reports/Sample_Migraine_Diary_Export_2026.csv`: **9,892 bytes**

## 5. Android APK Build & Verification
- File: `release/Android/MigraineDiary.apk` (**747 KB**)
- Built with official Android SDK API 35 (`aapt2`, `javac --release 17`, `d8`, `zipalign`, `apksigner`)
- `apksigner verify --verbose`: **VERIFIED** (APK Signature Scheme v2: `true`, v3: `true`)
- `aapt2 dump badging`: Package `org.migrainediary.app`, version `1.0.0`, `minSdkVersion 24`, `targetSdkVersion 35`, all 5 icon densities (`mdpi`–`xxxhdpi`), zero dangerous/network permissions
- Not tested on a physical Android device or emulator (none attached to build VM).
