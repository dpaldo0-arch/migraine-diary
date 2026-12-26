# Privacy, Security & Data Protection — Migraine Diary v1.0.0

## Where Your Medical Information Is Stored
- All real user records are stored strictly **locally on your device** inside IndexedDB (`migraine-diary-db`).
- Optional **Demonstration Mode** uses a completely separate local database (`migraine-diary-demo-db`).
- There is **no** account registration, **no** cloud database, **no** advertising SDK, **no** third-party analytics, and **no** transmission of your medical data to external servers.

## What Protection Is Actually Provided
- **Optional App PIN Lock:** In **Settings → Privacy & Security**, you can set a PIN hashed with **PBKDF2-SHA256** (150,000 iterations + random 16-byte salt). This restricts on-screen UI access inside the app. **It is not full database-level disk encryption.**
- **Encrypted Backups:** For confidential portable backups (e.g., storing on USB or cloud drive), use **Settings → Backup & Restore → Download Encrypted Backup**, which encrypts the full JSON backup using **AES-256-GCM** with a key derived via **PBKDF2-SHA256** (150,000 iterations + random salt + random IV).
- **Biometric Authentication:** Not wired to native Android Keystore biometrics in v1.0.0; use your device OS screen lock + optional App PIN.

## Data Loss Warning & Backups
Because data is stored locally without mandatory cloud sync:
- Uninstalling the app
- Clearing browser/site/app data
- Resetting or losing your device

...can result in permanent loss of your records. Export regular **JSON** or **Encrypted JSON** backups and store them in a safe location.

## Backup & Restore Workflow
1. **Export:** Open **Settings → Backup & Restore** → Download JSON Backup (or Encrypted Backup).
2. **Validate & Restore:** Click **Select Backup JSON File**. If encrypted, enter your password. Review the **Restore Preview** showing total attacks, new records, and detected duplicates.
3. Choose **Merge (Skip Duplicates)** to safely add missing records, or **Replace Existing Data** to overwrite the current database.
4. Run **Integrity Check** anytime to verify IDs, timestamps, pain score ranges, and duplicate signatures.

## Compliance & Medical Disclaimers
- Migraine Diary does **not** claim HIPAA compliance or certification.
- Migraine Diary is a patient-reported tracking tool. It does **not** diagnose medical conditions, prescribe medications, recommend dosage changes, or predict VA disability ratings.
