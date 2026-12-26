# Migraine Diary — Version 1.0.0

**Tagline:** Track your attacks. Understand your patterns.  
**Category:** Personal Health Management & Medical Documentation

Migraine Diary is a completely free, private, offline-first personal migraine tracker and medical documentation application designed for:
- Personal migraine management & long-term pattern tracking
- Neurology appointments & medical evaluations
- Monitoring medication effectiveness (without recommending treatments)
- Documenting functional impairment & prostrating episodes
- Supporting U.S. military veterans documenting their lived experience for VA claims (without auto-classifying or predicting VA ratings)

## Key Features
- **Zero Cost / Zero Cloud / Zero Ads:** No subscriptions, accounts, analytics, or external data uploads.
- **100% Local Persistence:** Stored privately on your device using IndexedDB (`migraine-diary-db`), isolated from optional Demonstration Mode (`migraine-diary-demo-db`).
- **Four Themes + Accessibility:** Light mode, Dark mode, System theme, and Extra-Dim migraine-friendly mode (low brightness, zero motion), plus adjustable text sizes (`Normal`, `Large`, `Extra Large`) and symbol+color indicators.
- **Quick Log & Full 9-Section Entry Form:** Record an attack in seconds or document every detail across Attack Details, Symptoms, Possible Triggers, Medications, Relief, Functional Impairment, Prostrating Status, Personal Diary Remarks, and Post-Migraine Recovery.
- **Persistent Attack Timer:** Calculates elapsed time from persisted timestamps across page navigation, restarts, and offline use.
- **Automatic Form Reset & Duplicate Prevention:** Save Unlimited distinct attacks on one date; prevents accidental double-saves via `clientRequestId`.
- **Interactive Calendar:** Month/year navigation, Jump to Today, highest-severity indicator, multi-attack counts, prostrating `[PRO]/[CPRO]` indicators, confirmed migraine-free `[MF]` days (never assumes missing days are migraine-free), and midnight/month/year boundary support.
- **Analytics & Medications:** Frequency, unique migraine days, non-overlapping migraine hours, severity breakdown, time-of-day/day-of-week distributions, and medication effectiveness comparisons (never treating missing relief as success).
- **Annual Printable PDF Report:** Locally bundled US Letter PDF generation covering January 1–December 31 with cover page, executive summary, annual chart, 12-month summary table, and 12 individual monthly sections with vector calendars and full untruncated remarks.
- **Security & Backups:** Manual JSON backups, password-protected **AES-256-GCM** encrypted backups (PBKDF2-SHA256), restore preview with duplicate detection (merge or replace), optional App PIN lock (PBKDF2-SHA256 hash for UI access), and database integrity checks.

## Release Folder Contents
- `release/Web/` — Production-ready installable offline Progressive Web App (PWA).
- `release/Android/` — Installable Android APK (`MigraineDiary.apk`), if compiled successfully, plus installation & permissions guide.
- `release/Windows/` — Windows installation/packaging instructions (native `.exe` installer not cross-compiled on Linux build host — PWA install works immediately on Windows Chrome/Edge!).
- `release/Reports/` — Fictional sample PDF reports and CSV export generated from Demo Mode data.
- `release/Documentation/` — User guide, installation guide, backup & restore guide, privacy documentation, test results, and known limitations.
