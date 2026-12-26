import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AppLockConfig,
  AppSettings,
  AttackDraft,
  BackupBundle,
  BackupMetadata,
  DailyCheckIn,
  MedicationPreset,
  MigraineAttack,
} from '../types/models';
import {
  createDefaultMedicationPresets,
  createDefaultSettings,
  DB_SCHEMA_VERSION,
} from '../constants/defaults';
import { classifySeverity } from '../utils/calculations';

interface MigraineDiaryDB extends DBSchema {
  attacks: {
    key: string;
    value: MigraineAttack;
    indexes: { 'by-startDate': string; 'by-clientRequestId': string };
  };
  medications: {
    key: string;
    value: MedicationPreset;
  };
  dailyCheckIns: {
    key: string;
    value: DailyCheckIn;
  };
  settings: {
    key: string;
    value: AppSettings;
  };
  drafts: {
    key: string;
    value: AttackDraft;
  };
  backups: {
    key: string;
    value: BackupMetadata;
  };
  appLock: {
    key: string;
    value: AppLockConfig;
  };
}

export const REAL_DB_NAME = 'migraine-diary-db';
export const DEMO_DB_NAME = 'migraine-diary-demo-db';

let currentDbName = REAL_DB_NAME;
const dbPromises = new Map<string, Promise<IDBPDatabase<MigraineDiaryDB>>>();

export function getActiveDbName(): string {
  return currentDbName;
}

export function setActiveDbMode(isDemo: boolean): void {
  currentDbName = isDemo ? DEMO_DB_NAME : REAL_DB_NAME;
}

export async function closeActiveDb(): Promise<void> {
  const existing = dbPromises.get(currentDbName);
  if (existing) {
    try {
      const db = await existing;
      db.close();
    } catch {
      // ignore close errors
    }
    dbPromises.delete(currentDbName);
  }
}

export function getDB(dbName: string = currentDbName): Promise<IDBPDatabase<MigraineDiaryDB>> {
  let promise = dbPromises.get(dbName);
  if (!promise) {
    promise = openDB<MigraineDiaryDB>(dbName, DB_SCHEMA_VERSION, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          const attackStore = db.createObjectStore('attacks', { keyPath: 'id' });
          attackStore.createIndex('by-startDate', 'startDate');
          attackStore.createIndex('by-clientRequestId', 'clientRequestId');
          db.createObjectStore('medications', { keyPath: 'id' });
          db.createObjectStore('dailyCheckIns', { keyPath: 'date' });
          db.createObjectStore('settings', { keyPath: 'id' });
          db.createObjectStore('drafts', { keyPath: 'id' });
          db.createObjectStore('backups', { keyPath: 'id' });
          db.createObjectStore('appLock', { keyPath: 'id' });
        }
        // Future schema migrations go here (if (oldVersion < 2) { ... })
      },
    });
    dbPromises.set(dbName, promise);
  }
  return promise;
}

export async function initializeDatabaseDefaults(dbName: string = currentDbName): Promise<void> {
  const db = await getDB(dbName);
  const existingSettings = await db.get('settings', 'app-settings');
  if (!existingSettings) {
    await db.put('settings', createDefaultSettings());
  }
  const medsCount = await db.count('medications');
  if (medsCount === 0) {
    const tx = db.transaction('medications', 'readwrite');
    for (const preset of createDefaultMedicationPresets()) {
      await tx.store.put(preset);
    }
    await tx.done;
  }
}

/* Attacks */
export async function getAllAttacks(): Promise<MigraineAttack[]> {
  const db = await getDB();
  const list = await db.getAll('attacks');
  return list
    .map((a) => {
      const mapLegacy = (val: string | null | undefined) =>
        val === 'mild' ? 'manageable' : val === 'prostrating' ? 'severe' : val;
      const nextSev = mapLegacy(a.severity as string) as MigraineAttack['severity'];
      const nextOverride = a.severityOverride ? (mapLegacy(a.severityOverride as string) as MigraineAttack['severityOverride']) : null;
      if (nextSev !== a.severity || nextOverride !== a.severityOverride) {
        return {
          ...a,
          severity: nextSev,
          severityOverride: nextOverride,
        };
      }
      return a;
    })
    .sort((a, b) => b.startTimestamp - a.startTimestamp);
}

export async function saveAttack(attack: MigraineAttack): Promise<{ saved: MigraineAttack; duplicatePrevented: boolean }> {
  const db = await getDB();
  // Prevent accidental double-saves via clientRequestId
  if (attack.clientRequestId) {
    const existing = await db.getFromIndex('attacks', 'by-clientRequestId', attack.clientRequestId);
    if (existing && existing.id !== attack.id) {
      return { saved: existing, duplicatePrevented: true };
    }
  }
  await db.put('attacks', attack);
  return { saved: attack, duplicatePrevented: false };
}

export async function deleteAttack(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('attacks', id);
}

export async function recalculateAllSeverities(settings: AppSettings): Promise<number> {
  const db = await getDB();
  const all = await db.getAll('attacks');
  const tx = db.transaction('attacks', 'readwrite');
  let updated = 0;
  for (const a of all) {
    const nextSev = classifySeverity(a.painPeak ?? a.painOnset, settings.severityThresholds, a.severityOverride);
    if (nextSev !== a.severity) {
      await tx.store.put({ ...a, severity: nextSev, updatedAt: new Date().toISOString() });
      updated++;
    }
  }
  await tx.done;
  return updated;
}

/* Medications / Presets */
export async function getAllMedications(): Promise<MedicationPreset[]> {
  const db = await getDB();
  const list = await db.getAll('medications');
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveMedication(med: MedicationPreset): Promise<void> {
  const db = await getDB();
  await db.put('medications', med);
}

export async function deleteMedication(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('medications', id);
}

/* Daily Check-Ins */
export async function getAllCheckIns(): Promise<DailyCheckIn[]> {
  const db = await getDB();
  return db.getAll('dailyCheckIns');
}

export async function saveCheckIn(checkIn: DailyCheckIn): Promise<void> {
  const db = await getDB();
  await db.put('dailyCheckIns', checkIn);
}

export async function deleteCheckIn(date: string): Promise<void> {
  const db = await getDB();
  await db.delete('dailyCheckIns', date);
}

/* Settings */
export async function getSettings(): Promise<AppSettings> {
  const db = await getDB();
  const s = await db.get('settings', 'app-settings');
  if (s) {
    if (s.severityThresholds && 'mildMax' in (s.severityThresholds as unknown as Record<string, unknown>)) {
      const upgraded: AppSettings = {
        ...s,
        severityThresholds: {
          manageableMax: 5,
          moderateMax: s.severityThresholds.moderateMax ?? 7,
        },
      };
      await db.put('settings', upgraded);
      return upgraded;
    }
    return s;
  }
  const def = createDefaultSettings();
  await db.put('settings', def);
  return def;
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDB();
  await db.put('settings', { ...settings, updatedAt: new Date().toISOString() });
}

/* Drafts */
export async function getDraft(): Promise<AttackDraft | undefined> {
  const db = await getDB();
  return db.get('drafts', 'active-draft');
}

export async function saveDraft(data: Partial<MigraineAttack>): Promise<void> {
  const db = await getDB();
  await db.put('drafts', {
    id: 'active-draft',
    savedAt: new Date().toISOString(),
    data,
  });
}

export async function clearDraft(): Promise<void> {
  const db = await getDB();
  await db.delete('drafts', 'active-draft');
}

/* Backups Metadata */
export async function getAllBackups(): Promise<BackupMetadata[]> {
  const db = await getDB();
  const list = await db.getAll('backups');
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function recordBackupMetadata(meta: BackupMetadata): Promise<void> {
  const db = await getDB();
  await db.put('backups', meta);
}

/* App Lock (stored only in real DB so demo mode never locks you out) */
export async function getAppLock(): Promise<AppLockConfig | undefined> {
  const db = await getDB(REAL_DB_NAME);
  return db.get('appLock', 'app-lock');
}

export async function saveAppLock(config: AppLockConfig): Promise<void> {
  const db = await getDB(REAL_DB_NAME);
  await db.put('appLock', config);
}

/* Backup Bundle Export & Restore */
export async function createBackupBundle(): Promise<BackupBundle> {
  const [attacks, medications, dailyCheckIns, settings] = await Promise.all([
    getAllAttacks(),
    getAllMedications(),
    getAllCheckIns(),
    getSettings(),
  ]);
  return {
    appName: 'Migraine Diary',
    schemaVersion: DB_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    encrypted: false,
    data: { attacks, medications, dailyCheckIns, settings },
  };
}

export interface RestorePreview {
  totalAttacks: number;
  newAttacks: number;
  duplicateAttacks: number;
  totalMedications: number;
  totalCheckIns: number;
  exportedAt: string;
  schemaVersion: number;
}

function isLikelyDuplicateAttack(a: MigraineAttack, existing: MigraineAttack[]): boolean {
  return existing.some(
    (e) =>
      e.id === a.id ||
      (e.startDate === a.startDate &&
        e.startTime === a.startTime &&
        e.painPeak === a.painPeak &&
        e.remarks.trim() === a.remarks.trim()),
  );
}

export function validateBackupBundle(obj: unknown): { valid: boolean; error?: string; bundle?: BackupBundle } {
  if (!obj || typeof obj !== 'object') return { valid: false, error: 'File is not valid JSON object.' };
  const candidate = obj as Partial<BackupBundle>;
  if (candidate.appName !== 'Migraine Diary') {
    return { valid: false, error: 'Not a recognized Migraine Diary backup file.' };
  }
  if (!candidate.data || typeof candidate.data !== 'object') {
    return { valid: false, error: 'Backup file is missing data section.' };
  }
  if (!Array.isArray(candidate.data.attacks)) {
    return { valid: false, error: 'Backup file has invalid attacks list.' };
  }
  if (!Array.isArray(candidate.data.medications)) {
    return { valid: false, error: 'Backup file has invalid medications list.' };
  }
  if (!Array.isArray(candidate.data.dailyCheckIns)) {
    return { valid: false, error: 'Backup file has invalid daily check-ins list.' };
  }
  return { valid: true, bundle: candidate as BackupBundle };
}

export async function previewBackupRestore(bundle: BackupBundle): Promise<RestorePreview> {
  const existing = await getAllAttacks();
  let duplicateAttacks = 0;
  for (const a of bundle.data.attacks) {
    if (isLikelyDuplicateAttack(a, existing)) duplicateAttacks++;
  }
  return {
    totalAttacks: bundle.data.attacks.length,
    newAttacks: bundle.data.attacks.length - duplicateAttacks,
    duplicateAttacks,
    totalMedications: bundle.data.medications.length,
    totalCheckIns: bundle.data.dailyCheckIns.length,
    exportedAt: bundle.exportedAt,
    schemaVersion: bundle.schemaVersion,
  };
}

export async function restoreBackupBundle(
  bundle: BackupBundle,
  mode: 'merge' | 'replace',
): Promise<{ importedAttacks: number; skippedDuplicates: number; importedMeds: number; importedCheckIns: number }> {
  const db = await getDB();
  const existingAttacks = mode === 'merge' ? await db.getAll('attacks') : [];

  const tx = db.transaction(['attacks', 'medications', 'dailyCheckIns', 'settings'], 'readwrite');
  if (mode === 'replace') {
    await tx.objectStore('attacks').clear();
    await tx.objectStore('medications').clear();
    await tx.objectStore('dailyCheckIns').clear();
  }

  let importedAttacks = 0;
  let skippedDuplicates = 0;
  for (const attack of bundle.data.attacks) {
    if (mode === 'merge' && isLikelyDuplicateAttack(attack, existingAttacks)) {
      skippedDuplicates++;
      continue;
    }
    await tx.objectStore('attacks').put(attack);
    importedAttacks++;
  }

  for (const med of bundle.data.medications) {
    await tx.objectStore('medications').put(med);
  }

  for (const ci of bundle.data.dailyCheckIns) {
    await tx.objectStore('dailyCheckIns').put(ci);
  }

  if (bundle.data.settings && mode === 'replace') {
    await tx.objectStore('settings').put({ ...bundle.data.settings, id: 'app-settings' });
  }

  await tx.done;
  return {
    importedAttacks,
    skippedDuplicates,
    importedMeds: bundle.data.medications.length,
    importedCheckIns: bundle.data.dailyCheckIns.length,
  };
}

export interface IntegrityReport {
  checkedAt: string;
  attackCount: number;
  medicationCount: number;
  checkInCount: number;
  issues: string[];
  duplicatesFound: number;
  healthy: boolean;
}

export async function runIntegrityCheck(): Promise<IntegrityReport> {
  const [attacks, meds, checkIns] = await Promise.all([
    getAllAttacks(),
    getAllMedications(),
    getAllCheckIns(),
  ]);
  const issues: string[] = [];
  const ids = new Set<string>();
  const signatures = new Map<string, number>();
  let duplicatesFound = 0;

  for (const a of attacks) {
    if (!a.id) issues.push(`Attack ${a.code || '(unknown)'} is missing a unique ID.`);
    if (ids.has(a.id)) issues.push(`Duplicate ID detected: ${a.id}`);
    ids.add(a.id);

    if (!a.startDate || Number.isNaN(a.startTimestamp)) {
      issues.push(`Attack ${a.code} has an invalid start date or timestamp.`);
    }
    if (a.endTimestamp !== null && a.endTimestamp < a.startTimestamp) {
      issues.push(`Attack ${a.code} has an end time earlier than its start time.`);
    }
    if (a.painPeak !== null && (a.painPeak < 1 || a.painPeak > 10)) {
      issues.push(`Attack ${a.code} has an out-of-range peak pain score (${a.painPeak}).`);
    }

    const sig = `${a.startDate}|${a.startTime}|${a.painPeak ?? ''}`;
    const count = (signatures.get(sig) || 0) + 1;
    signatures.set(sig, count);
    if (count > 1) duplicatesFound++;
  }

  return {
    checkedAt: new Date().toISOString(),
    attackCount: attacks.length,
    medicationCount: meds.length,
    checkInCount: checkIns.length,
    issues,
    duplicatesFound,
    healthy: issues.length === 0,
  };
}

export async function clearAllDataInCurrentDb(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['attacks', 'medications', 'dailyCheckIns', 'settings', 'drafts', 'backups'], 'readwrite');
  await tx.objectStore('attacks').clear();
  await tx.objectStore('medications').clear();
  await tx.objectStore('dailyCheckIns').clear();
  await tx.objectStore('settings').clear();
  await tx.objectStore('drafts').clear();
  await tx.objectStore('backups').clear();
  await tx.done;
  await initializeDatabaseDefaults();
}

export async function getStorageEstimate(): Promise<{ usageBytes: number | null; quotaBytes: number | null }> {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        usageBytes: est.usage ?? null,
        quotaBytes: est.quota ?? null,
      };
    } catch {
      return { usageBytes: null, quotaBytes: null };
    }
  }
  return { usageBytes: null, quotaBytes: null };
}
