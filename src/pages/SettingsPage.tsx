import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Download,
  Lock,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { DateFormat, EncryptedBackupEnvelope, TextSize, ThemeMode, TimeFormat } from '../types/models';
import { APP_NAME, APP_VERSION } from '../constants/defaults';
import {
  clearAllDataInCurrentDb,
  createBackupBundle,
  getStorageEstimate,
  previewBackupRestore,
  restoreBackupBundle,
  runIntegrityCheck,
  validateBackupBundle,
  type IntegrityReport,
  type RestorePreview,
} from '../db/database';
import { decryptBackup, encryptBackup, hashPin, isWebCryptoAvailable } from '../utils/crypto';
import { safeFilenameDate } from '../utils/dateTime';
import { triggerBrowserDownload } from '../utils/export';
import { generateId } from '../utils/id';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    updateSettings,
    attacks,
    medications,
    checkIns,
    backups,
    addBackupRecord,
    appLock,
    updateAppLock,
    isDemoMode,
    toggleDemoMode,
    refreshData,
    showToast,
  } = useApp();

  const [fullName, setFullName] = useState(settings.patientProfile.fullName);
  const [dob, setDob] = useState(settings.patientProfile.dateOfBirth);
  const [provider, setProvider] = useState(settings.patientProfile.healthcareProvider);
  const [profileNotes, setProfileNotes] = useState(settings.patientProfile.notes);

  const [manageableMax, setManageableMax] = useState(settings.severityThresholds.manageableMax);
  const [mildMax, setMildMax] = useState(settings.severityThresholds.mildMax);
  const [moderateMax, setModerateMax] = useState(settings.severityThresholds.moderateMax);

  const [backupPassword, setBackupPassword] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const [pendingRestore, setPendingRestore] = useState<{
    bundle: ReturnType<typeof validateBackupBundle>['bundle'];
    preview: RestorePreview;
  } | null>(null);
  const [pendingEncrypted, setPendingEncrypted] = useState<EncryptedBackupEnvelope | null>(null);
  const [restoreError, setRestoreError] = useState('');
  const [storageInfo, setStorageInfo] = useState<{ usageBytes: number | null; quotaBytes: number | null }>({
    usageBytes: null,
    quotaBytes: null,
  });
  const [integrityReport, setIntegrityReport] = useState<IntegrityReport | null>(null);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const notificationSupported = typeof window !== 'undefined' && 'Notification' in window;

  useEffect(() => {
    setFullName(settings.patientProfile.fullName);
    setDob(settings.patientProfile.dateOfBirth);
    setProvider(settings.patientProfile.healthcareProvider);
    setProfileNotes(settings.patientProfile.notes);
    setManageableMax(settings.severityThresholds.manageableMax);
    setMildMax(settings.severityThresholds.mildMax);
    setModerateMax(settings.severityThresholds.moderateMax);
  }, [settings]);

  useEffect(() => {
    void getStorageEstimate().then(setStorageInfo);
  }, [attacks.length, medications.length]);

  const saveProfile = async () => {
    await updateSettings({
      ...settings,
      patientProfile: {
        fullName: fullName.trim(),
        dateOfBirth: dob,
        healthcareProvider: provider.trim(),
        notes: profileNotes.trim(),
      },
    });
    showToast('Patient profile saved locally.', 'success');
  };

  const saveThresholds = async () => {
    const mMax = Math.max(1, Math.min(7, Number(manageableMax)));
    const mlMax = Math.max(mMax + 1, Math.min(8, Number(mildMax)));
    const modMax = Math.max(mlMax + 1, Math.min(9, Number(moderateMax)));
    await updateSettings(
      {
        ...settings,
        severityThresholds: { manageableMax: mMax, mildMax: mlMax, moderateMax: modMax },
      },
      true,
    );
    showToast('Pain type thresholds updated and existing records reclassified.', 'success');
  };

  const handleManualBackup = async (encrypted: boolean) => {
    if (encrypted && !backupPassword) {
      showToast('Enter a password to encrypt the backup.', 'error');
      return;
    }
    const bundle = await createBackupBundle();
    const dateStamp = safeFilenameDate();
    if (encrypted) {
      const env = await encryptBackup(bundle, backupPassword);
      const filename = `Migraine_Diary_Encrypted_Backup_${dateStamp}.json`;
      triggerBrowserDownload(JSON.stringify(env, null, 2), filename, 'application/json');
      await addBackupRecord({
        id: generateId(),
        createdAt: new Date().toISOString(),
        attackCount: bundle.data.attacks.length,
        medicationCount: bundle.data.medications.length,
        checkInCount: bundle.data.dailyCheckIns.length,
        encrypted: true,
        format: 'json',
        filename,
      });
      setBackupPassword('');
      showToast(`Encrypted backup downloaded: ${filename}`, 'success');
    } else {
      const filename = `Migraine_Diary_Backup_${dateStamp}.json`;
      triggerBrowserDownload(JSON.stringify(bundle, null, 2), filename, 'application/json');
      await addBackupRecord({
        id: generateId(),
        createdAt: new Date().toISOString(),
        attackCount: bundle.data.attacks.length,
        medicationCount: bundle.data.medications.length,
        checkInCount: bundle.data.dailyCheckIns.length,
        encrypted: false,
        format: 'json',
        filename,
      });
      showToast(`Backup downloaded: ${filename}`, 'success');
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoreError('');
    setPendingRestore(null);
    setPendingEncrypted(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (parsed.encrypted === true && parsed.ciphertextB64) {
        setPendingEncrypted(parsed as unknown as EncryptedBackupEnvelope);
        return;
      }
      const checked = validateBackupBundle(parsed);
      if (!checked.valid || !checked.bundle) {
        setRestoreError(checked.error || 'Invalid backup file.');
        return;
      }
      const preview = await previewBackupRestore(checked.bundle);
      setPendingRestore({ bundle: checked.bundle, preview });
    } catch {
      setRestoreError('Could not read file as valid JSON backup.');
    }
  };

  const handleDecryptRestore = async () => {
    if (!pendingEncrypted || !restorePassword) return;
    setRestoreError('');
    try {
      const decrypted = await decryptBackup(pendingEncrypted, restorePassword);
      const checked = validateBackupBundle(decrypted);
      if (!checked.valid || !checked.bundle) {
        setRestoreError(checked.error || 'Decrypted file structure is invalid.');
        return;
      }
      const preview = await previewBackupRestore(checked.bundle);
      setPendingEncrypted(null);
      setRestorePassword('');
      setPendingRestore({ bundle: checked.bundle, preview });
    } catch {
      setRestoreError('Incorrect password or corrupted encrypted backup.');
    }
  };

  const executeRestore = async (mode: 'merge' | 'replace') => {
    if (!pendingRestore?.bundle) return;
    const res = await restoreBackupBundle(pendingRestore.bundle, mode);
    await refreshData();
    setPendingRestore(null);
    showToast(
      `Restored ${res.importedAttacks} attack(s)` +
        (res.skippedDuplicates > 0 ? `, skipped ${res.skippedDuplicates} duplicate(s).` : '.'),
      'success',
    );
  };

  const handleEnablePin = async () => {
    if (newPin.length < 4) {
      showToast('PIN must be at least 4 digits/characters.', 'error');
      return;
    }
    if (newPin !== confirmPin) {
      showToast('PIN entries do not match.', 'error');
      return;
    }
    const hashed = await hashPin(newPin);
    await updateAppLock({
      id: 'app-lock',
      enabled: true,
      ...hashed,
      updatedAt: new Date().toISOString(),
    });
    setNewPin('');
    setConfirmPin('');
    showToast('App PIN lock enabled.', 'success');
  };

  const handleDisablePin = async () => {
    await updateAppLock({
      id: 'app-lock',
      enabled: false,
      saltHex: '',
      hashHex: '',
      iterations: 0,
      updatedAt: new Date().toISOString(),
    });
    showToast('App PIN lock disabled.', 'info');
  };

  const handleRequestNotifications = async () => {
    if (!notificationSupported) {
      showToast('Notifications are not supported in this browser/device context.', 'error');
      return;
    }
    const perm = await Notification.requestPermission();
    showToast(`Notification permission: ${perm}`, perm === 'granted' ? 'success' : 'info');
  };

  const handleDeleteAll = async () => {
    if (deleteConfirmText !== 'DELETE') return;
    await clearAllDataInCurrentDb();
    await refreshData();
    setDeleteConfirmText('');
    showToast('All local data in this diary has been permanently deleted.', 'info');
  };

  return (
    <div className="stack-lg">
      {/* Appearance & Accessibility */}
      <section className="card stack">
        <h2>Appearance &amp; Accessibility</h2>
        <div className="grid-2">
          <div className="form-field">
            <label className="form-label" htmlFor="set-theme">Theme</label>
            <select
              id="set-theme"
              className="select"
              value={settings.theme}
              onChange={(e) => updateSettings({ ...settings, theme: e.target.value as ThemeMode })}
            >
              <option value="light">Light mode</option>
              <option value="dark">Dark mode</option>
              <option value="system">System theme</option>
              <option value="extra-dim">Extra-dim migraine-friendly mode</option>
            </select>
            <span className="form-hint">Extra-dim lowers brightness and disables transitions for photophobia relief.</span>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="set-text-size">Text size</label>
            <select
              id="set-text-size"
              className="select"
              value={settings.textSize}
              onChange={(e) => updateSettings({ ...settings, textSize: e.target.value as TextSize })}
            >
              <option value="normal">Normal</option>
              <option value="large">Large</option>
              <option value="xlarge">Extra Large</option>
            </select>
          </div>
        </div>

        <div className="grid-3">
          <div className="form-field">
            <label className="form-label" htmlFor="set-date-fmt">Date format</label>
            <select
              id="set-date-fmt"
              className="select"
              value={settings.dateFormat}
              onChange={(e) => updateSettings({ ...settings, dateFormat: e.target.value as DateFormat })}
            >
              <option value="MM/DD/YYYY">MM/DD/YYYY (US)</option>
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD (ISO)</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="set-time-fmt">Time format</label>
            <select
              id="set-time-fmt"
              className="select"
              value={settings.timeFormat}
              onChange={(e) => updateSettings({ ...settings, timeFormat: e.target.value as TimeFormat })}
            >
              <option value="12h">12-hour (AM/PM)</option>
              <option value="24h">24-hour</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="set-tz">Time zone</label>
            <input
              id="set-tz"
              type="text"
              className="input"
              value={settings.timeZone}
              onChange={(e) => updateSettings({ ...settings, timeZone: e.target.value })}
            />
          </div>
        </div>
      </section>

      {/* Optional Patient Profile */}
      <section className="card stack">
        <div>
          <h2>Patient Profile (Optional, Local Only)</h2>
          <p className="text-xs text-muted">Used optionally on printable PDF medical reports.</p>
        </div>
        <div className="grid-2">
          <div className="form-field">
            <label className="form-label" htmlFor="prof-name">Full name</label>
            <input id="prof-name" type="text" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="prof-dob">Date of birth</label>
            <input id="prof-dob" type="date" className="input" value={dob} onChange={(e) => setDob(e.target.value)} />
          </div>
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="prof-provider">Healthcare provider</label>
          <input id="prof-provider" type="text" className="input" value={provider} onChange={(e) => setProvider(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="prof-notes">Additional notes</label>
          <textarea id="prof-notes" className="textarea" style={{ minHeight: 70 }} value={profileNotes} onChange={(e) => setProfileNotes(e.target.value)} />
        </div>
        <div>
          <button type="button" className="btn btn-primary btn-sm" onClick={saveProfile}>
            Save Profile
          </button>
        </div>
      </section>

      {/* Pain Type Thresholds */}
      <section className="card stack">
        <h2>Pain Type Thresholds</h2>
        <div className="grid-3">
          <div className="form-field">
            <label className="form-label" htmlFor="thr-m">Manageable max (1–{manageableMax})</label>
            <input
              id="thr-m"
              type="number"
              min="1"
              max="7"
              className="input"
              value={manageableMax}
              onChange={(e) => setManageableMax(Number(e.target.value))}
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="thr-mld">Mild max ({manageableMax + 1}–{mildMax})</label>
            <input
              id="thr-mld"
              type="number"
              min={manageableMax + 1}
              max="8"
              className="input"
              value={mildMax}
              onChange={(e) => setMildMax(Number(e.target.value))}
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="thr-mod">Moderate max ({mildMax + 1}–{moderateMax})</label>
            <input
              id="thr-mod"
              type="number"
              min={mildMax + 1}
              max="9"
              className="input"
              value={moderateMax}
              onChange={(e) => setModerateMax(Number(e.target.value))}
            />
          </div>
        </div>
        <div className="row-between">
          <p className="text-xs text-muted">
            Pain types: Manageable (1–{manageableMax}), Mild ({manageableMax + 1}–{mildMax}), Moderate ({mildMax + 1}–{moderateMax}), Prostrating ({moderateMax + 1}–10).
          </p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={saveThresholds}>
            Apply Thresholds
          </button>
        </div>
      </section>

      {/* Demonstration Mode */}
      <section className="card row-between">
        <div>
          <h2>Demonstration Mode</h2>
          <p className="text-sm text-muted">
            Explore charts, calendar, and annual PDF reports using clearly labeled fictional data in an isolated database. Your real diary is never modified.
          </p>
        </div>
        <button
          type="button"
          className={`btn ${isDemoMode ? 'btn-danger-outline' : 'btn-navy'}`}
          onClick={() => toggleDemoMode(!isDemoMode)}
        >
          {isDemoMode ? 'Exit Demo Mode' : 'Enter Demo Mode'}
        </button>
      </section>

      {/* Backup & Restore */}
      <section className="card stack">
        <div className="row-between">
          <div>
            <h2><Database size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />Backup &amp; Restore</h2>
            <p className="text-xs text-muted">
              Saved records: <strong>{attacks.length}</strong> attacks • <strong>{medications.length}</strong> medications • <strong>{checkIns.length}</strong> daily check-ins
              {backups[0] ? ` • Last backup: ${new Date(backups[0].createdAt).toLocaleString()}` : ' • No backup recorded yet'}
            </p>
            {storageInfo.usageBytes !== null && (
              <p className="text-xs text-muted">
                Local browser storage used: {(storageInfo.usageBytes / 1024).toFixed(1)} KB
                {storageInfo.quotaBytes ? ` of ${(storageInfo.quotaBytes / (1024 * 1024)).toFixed(0)} MB available` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={async () => setIntegrityReport(await runIntegrityCheck())}
          >
            Run Integrity Check
          </button>
        </div>

        {integrityReport && (
          <div className={`alert ${integrityReport.healthy ? 'alert-success' : 'alert-warning'} text-xs stack-sm`}>
            <div>
              <strong>Integrity Check:</strong> {integrityReport.healthy ? 'Database healthy.' : `${integrityReport.issues.length} issue(s) found.`}{' '}
              Possible duplicates by date/time/pain: {integrityReport.duplicatesFound}.
            </div>
            {integrityReport.issues.map((issue, idx) => (
              <div key={idx}>• {issue}</div>
            ))}
          </div>
        )}

        <div className="grid-2">
          <div className="card card-compact stack-sm" style={{ background: 'var(--bg-surface-alt)' }}>
            <h3>Export Backup</h3>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => handleManualBackup(false)}>
              <Download size={15} /> Download JSON Backup
            </button>
            {isWebCryptoAvailable() && (
              <>
                <hr className="divider" />
                <div className="form-field">
                  <label className="form-label text-xs" htmlFor="bk-pwd">Optional password for AES-256-GCM encrypted backup</label>
                  <input
                    id="bk-pwd"
                    type="password"
                    className="input"
                    placeholder="Enter strong password"
                    value={backupPassword}
                    onChange={(e) => setBackupPassword(e.target.value)}
                  />
                </div>
                <button type="button" className="btn btn-navy btn-sm" onClick={() => handleManualBackup(true)}>
                  <Lock size={15} /> Download Encrypted Backup
                </button>
              </>
            )}
          </div>

          <div className="card card-compact stack-sm" style={{ background: 'var(--bg-surface-alt)' }}>
            <h3>Import / Restore Backup</h3>
            <input ref={fileInputRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleFileSelected} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileInputRef.current?.click()}>
              <Upload size={15} /> Select Backup JSON File
            </button>
            {restoreError && <div className="alert alert-danger text-xs">{restoreError}</div>}
            {pendingEncrypted && (
              <div className="stack-sm">
                <p className="text-xs fw-600">Encrypted backup detected. Enter password to decrypt:</p>
                <input
                  type="password"
                  className="input"
                  value={restorePassword}
                  onChange={(e) => setRestorePassword(e.target.value)}
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={handleDecryptRestore}>
                  Decrypt &amp; Preview
                </button>
              </div>
            )}
            {pendingRestore && (
              <div className="alert alert-info stack-sm text-xs">
                <div>
                  <strong>Restore Preview:</strong> {pendingRestore.preview.totalAttacks} attack(s) ({pendingRestore.preview.newAttacks} new, {pendingRestore.preview.duplicateAttacks} duplicate), {pendingRestore.preview.totalMedications} medication(s), {pendingRestore.preview.totalCheckIns} check-in(s).
                </div>
                <div className="row" style={{ gap: '0.4rem' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => executeRestore('merge')}>
                    Merge (Skip Duplicates)
                  </button>
                  <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => executeRestore('replace')}>
                    Replace Existing Data
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPendingRestore(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Reminders (honest support reporting) */}
      <section className="card stack-sm">
        <div className="row-between">
          <div>
            <h2>Optional Reminders</h2>
            <p className="text-xs text-muted">
              {notificationSupported
                ? 'Browser Notification API is available on this device. Scheduled background reminders when closed are supported only on platforms with local notification scheduling (e.g., Android app).'
                : 'Your current browser or environment does not support local notifications. Reminders cannot be delivered automatically here.'}
            </p>
          </div>
          {notificationSupported && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleRequestNotifications}>
              Check / Request Permission
            </button>
          )}
        </div>
        <div className="grid-2">
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={settings.reminders.dailyCheckInEnabled}
              onChange={(e) =>
                updateSettings({ ...settings, reminders: { ...settings.reminders, dailyCheckInEnabled: e.target.checked } })
              }
            />
            <span>Daily migraine diary check-in ({settings.reminders.dailyCheckInTime})</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={settings.reminders.ongoingAttackEnabled}
              onChange={(e) =>
                updateSettings({ ...settings, reminders: { ...settings.reminders, ongoingAttackEnabled: e.target.checked } })
              }
            />
            <span>Complete ongoing attack entry</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={settings.reminders.medicationReliefEnabled}
              onChange={(e) =>
                updateSettings({ ...settings, reminders: { ...settings.reminders, medicationReliefEnabled: e.target.checked } })
              }
            />
            <span>Update medication relief info</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={settings.reminders.monthlyBackupEnabled}
              onChange={(e) =>
                updateSettings({ ...settings, reminders: { ...settings.reminders, monthlyBackupEnabled: e.target.checked } })
              }
            />
            <span>Monthly report &amp; backup reminder</span>
          </label>
        </div>
      </section>

      {/* Privacy & App Security */}
      <section className="card stack">
        <h2><Shield size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />Privacy &amp; Security</h2>
        <div className="alert alert-warning text-xs">
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <div>
            <strong>Data Loss Warning:</strong> All medical records are stored locally on this device in IndexedDB. Uninstalling the app, clearing browser/app storage, or losing your device can permanently erase your records. Create regular backups.
          </div>
        </div>
        <div className="text-sm text-secondary stack-sm" style={{ gap: '0.35rem' }}>
          <div><strong>Where data is stored:</strong> Locally in your device/browser IndexedDB database (<code>migraine-diary-db</code>). Demonstration Mode uses a separate database (<code>migraine-diary-demo-db</code>).</div>
          <div><strong>Does anything leave your device?</strong> No. There are no accounts, no ads, no third-party analytics, and zero silent uploads.</div>
          <div><strong>Actual protection provided:</strong> The optional App PIN below restricts UI access inside the app using a salted PBKDF2-SHA256 hash — it is <em>not</em> database-level disk encryption. For encrypted portable copies, use the password-protected AES-256-GCM encrypted backup option above.</div>
          <div><strong>Compliance note:</strong> Migraine Diary is a personal consumer tracking tool and does not claim HIPAA certification.</div>
        </div>

        <hr className="divider" />

        <div className="stack-sm">
          <h3>Application PIN Lock</h3>
          {appLock?.enabled ? (
            <div className="row">
              <span className="badge badge-manageable">PIN Lock Active</span>
              <button type="button" className="btn btn-danger-outline btn-sm" onClick={handleDisablePin}>
                Disable PIN Lock
              </button>
            </div>
          ) : (
            <div className="row" style={{ gap: '0.5rem' }}>
              <input
                type="password"
                inputMode="numeric"
                className="input"
                style={{ width: 160 }}
                placeholder="New PIN (4+)"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
              />
              <input
                type="password"
                inputMode="numeric"
                className="input"
                style={{ width: 160 }}
                placeholder="Confirm PIN"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
              />
              <button type="button" className="btn btn-primary btn-sm" onClick={handleEnablePin}>
                Enable PIN Lock
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Danger Zone */}
      <section className="card stack-sm" style={{ borderColor: 'var(--sev-severe-border)' }}>
        <h2 className="text-danger"><Trash2 size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />Delete All Data</h2>
        <p className="text-sm text-muted">
          Permanently delete all migraine attacks, medications, check-ins, drafts, and settings in the currently active database ({isDemoMode ? 'Demo DB' : 'Real Diary DB'}). Type <strong>DELETE</strong> to confirm.
        </p>
        <div className="row" style={{ gap: '0.5rem' }}>
          <input
            type="text"
            className="input"
            style={{ width: 180 }}
            placeholder="Type DELETE"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
          />
          <button type="button" className="btn btn-danger btn-sm" disabled={deleteConfirmText !== 'DELETE'} onClick={handleDeleteAll}>
            Permanently Delete All Data
          </button>
        </div>
      </section>

      {/* About & Medical Disclaimer */}
      <section className="card stack-sm">
        <h2>About {APP_NAME}</h2>
        <p className="text-sm text-secondary">
          Version <strong>{APP_VERSION}</strong> • Free, private, offline-first personal health documentation software.
        </p>
        <p className="text-xs text-muted">
          <strong>Medical Disclaimer:</strong> Migraine Diary is a personal tracking and documentation tool. It does not diagnose medical conditions, recommend treatments, predict VA disability ratings, or replace professional medical care. If you experience sudden, severe, or changing neurological symptoms, seek immediate medical attention.
        </p>
      </section>
    </div>
  );
};
