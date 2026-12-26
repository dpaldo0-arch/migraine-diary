import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearAllDataInCurrentDb,
  closeActiveDb,
  createBackupBundle,
  deleteAttack,
  getAllAttacks,
  getDraft,
  initializeDatabaseDefaults,
  previewBackupRestore,
  restoreBackupBundle,
  runIntegrityCheck,
  saveAttack,
  saveDraft,
  setActiveDbMode,
  validateBackupBundle,
} from '../db/database';
import { classifySeverity } from '../utils/calculations';
import { decryptBackup, encryptBackup, hashPin, verifyPin } from '../utils/crypto';
import { parseLocalDateTime } from '../utils/dateTime';
import { buildDemoDataset } from '../data/demoData';
import type { MigraineAttack } from '../types/models';

function sampleAttack(id: string, reqId: string, startDate: string, startTime: string): MigraineAttack {
  return {
    id,
    code: `ATK-2026-${id}`,
    clientRequestId: reqId,
    startDate,
    startTime,
    endDate: startDate,
    endTime: '14:00',
    startTimestamp: parseLocalDateTime(startDate, startTime),
    endTimestamp: parseLocalDateTime(startDate, '14:00'),
    durationMinutes: 240,
    durationIsManual: false,
    isOngoing: false,
    isEstimated: false,
    timeZone: 'UTC',
    location: 'Home',
    painOnset: 5,
    painPeak: 8,
    painAfterTreatment: 3,
    severityOverride: null,
    severity: classifySeverity(8),
    symptoms: ['Throbbing headache', 'Light sensitivity'],
    symptomsRemarks: '',
    possibleTriggers: ['Stress'],
    medications: [],
    reliefOutcome: 'partial',
    reliefMethods: ['Dark and quiet room'],
    reliefRemarks: '',
    functionalImpairment: {
      impacts: ['Needed to lie down'],
      workHoursMissed: 2,
      schoolHoursMissed: null,
      activitiesCanceled: '',
      assistanceReceived: '',
      supervisorNotified: false,
      medicalAppointmentsMissed: '',
      urgentCareOrEdVisit: false,
      urgentCareNotes: '',
      remarks: '',
    },
    prostrating: {
      isProstrating: 'yes',
      isCompletelyProstrating: 'no',
      requiredStoppingActivities: true,
      requiredLyingDown: true,
      ordinaryActivitiesImpossible: false,
      incapacitationDurationMinutes: 120,
      remarks: '',
    },
    remarks: 'Long test remark preserving full diary entry text.',
    recovery: { symptoms: ['Fatigue'], recoveryDurationMinutes: 60, resumedNormalDate: '', resumedNormalTime: '', remarks: '' },
    isIncomplete: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

describe('Database persistence, duplicate prevention, demo isolation & backup', () => {
  beforeEach(async () => {
    setActiveDbMode(false);
    await initializeDatabaseDefaults();
    await clearAllDataInCurrentDb();
  });

  it('saves, edits, prevents accidental duplicate saves, and deletes attacks', async () => {
    const a1 = sampleAttack('0001', 'req-1', '2026-06-01', '10:00');
    const first = await saveAttack(a1);
    expect(first.duplicatePrevented).toBe(false);

    // Same clientRequestId with different id -> blocked as duplicate
    const dup = sampleAttack('0002', 'req-1', '2026-06-01', '10:00');
    const second = await saveAttack(dup);
    expect(second.duplicatePrevented).toBe(true);
    expect((await getAllAttacks()).length).toBe(1);

    // Distinct attack on same date -> allowed!
    const separate = sampleAttack('0003', 'req-2', '2026-06-01', '16:00');
    await saveAttack(separate);
    expect((await getAllAttacks()).length).toBe(2);

    // Delete
    await deleteAttack('0001');
    expect((await getAllAttacks()).length).toBe(1);
  });

  it('persists drafts and isolates Demo DB from Real DB (including appLock reads)', async () => {
    const { getActiveDbName, getAppLock, DEMO_DB_NAME } = await import('../db/database');
    await saveDraft({ remarks: 'Unsaved attack notes' });
    const d = await getDraft();
    expect(d?.data.remarks).toBe('Unsaved attack notes');

    await saveAttack(sampleAttack('real-1', 'req-r1', '2026-07-01', '09:00'));

    // Switch to demo DB
    await closeActiveDb();
    setActiveDbMode(true);
    await initializeDatabaseDefaults();
    await clearAllDataInCurrentDb();
    const demo = buildDemoDataset(2026);
    for (const a of demo.attacks) await saveAttack(a);
    // Regression: reading appLock from real DB must NOT switch active mode away from Demo DB!
    await getAppLock();
    expect(getActiveDbName()).toBe(DEMO_DB_NAME);
    expect((await getAllAttacks()).length).toBe(demo.attacks.length);

    // Switch back to real DB -> completely untouched!
    await closeActiveDb();
    setActiveDbMode(false);
    await initializeDatabaseDefaults();
    const real = await getAllAttacks();
    expect(real.length).toBe(1);
    expect(real[0].id).toBe('real-1');
  });

  it('validates, previews duplicates, merges and replaces backups, and passes integrity checks', async () => {
    const a1 = sampleAttack('b1', 'rb1', '2026-08-01', '08:00');
    await saveAttack(a1);
    const bundle = await createBackupBundle();
    expect(validateBackupBundle(bundle).valid).toBe(true);
    expect(validateBackupBundle({ bad: true }).valid).toBe(false);

    const preview = await previewBackupRestore(bundle);
    expect(preview.totalAttacks).toBe(1);
    expect(preview.duplicateAttacks).toBe(1);
    expect(preview.newAttacks).toBe(0);

    // Merge skips duplicate
    const merged = await restoreBackupBundle(bundle, 'merge');
    expect(merged.skippedDuplicates).toBe(1);
    expect(merged.importedAttacks).toBe(0);

    // Replace restores cleanly
    const replaced = await restoreBackupBundle(bundle, 'replace');
    expect(replaced.importedAttacks).toBe(1);

    const check = await runIntegrityCheck();
    expect(check.healthy).toBe(true);
    expect(check.attackCount).toBe(1);
  });

  it('hashes/verifies PIN and encrypts/decrypts backups with AES-256-GCM', async () => {
    const hashed = await hashPin('4829');
    expect(await verifyPin('4829', hashed.saltHex, hashed.hashHex, hashed.iterations)).toBe(true);
    expect(await verifyPin('1111', hashed.saltHex, hashed.hashHex, hashed.iterations)).toBe(false);

    await saveAttack(sampleAttack('enc-1', 're1', '2026-09-01', '10:00'));
    const bundle = await createBackupBundle();
    const encrypted = await encryptBackup(bundle, 'StrongTestPass#2026');
    expect(encrypted.encrypted).toBe(true);
    expect(encrypted.algorithm).toBe('AES-GCM-256');

    const decrypted = await decryptBackup(encrypted, 'StrongTestPass#2026');
    expect(decrypted.data.attacks[0].id).toBe('enc-1');

    await expect(decryptBackup(encrypted, 'WrongPassword')).rejects.toThrow();
  });
});
