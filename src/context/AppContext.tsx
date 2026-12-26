import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppLockConfig,
  AppSettings,
  AttackDraft,
  BackupMetadata,
  DailyCheckIn,
  MedicationPreset,
  MigraineAttack,
  NavPage,
} from '../types/models';
import { createDefaultSettings } from '../constants/defaults';
import {
  clearDraft as dbClearDraft,
  closeActiveDb,
  deleteAttack as dbDeleteAttack,
  deleteCheckIn as dbDeleteCheckIn,
  deleteMedication as dbDeleteMedication,
  getAllAttacks,
  getAllBackups,
  getAllCheckIns,
  getAllMedications,
  getAppLock,
  getDraft,
  getSettings,
  initializeDatabaseDefaults,
  recalculateAllSeverities,
  recordBackupMetadata as dbRecordBackupMetadata,
  saveAppLock as dbSaveAppLock,
  saveAttack as dbSaveAttack,
  saveCheckIn as dbSaveCheckIn,
  saveDraft as dbSaveDraft,
  saveMedication as dbSaveMedication,
  saveSettings as dbSaveSettings,
  setActiveDbMode,
} from '../db/database';
import { buildDemoDataset } from '../data/demoData';
import { generateAttackCode, generateId } from '../utils/id';
import { calculateMinutesBetween, nowTimeString, parseLocalDateTime, todayDateString } from '../utils/dateTime';
import { classifySeverity } from '../utils/calculations';

export interface ToastItem {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

export interface AttackModalState {
  isOpen: boolean;
  mode: 'quick' | 'full';
  editingAttack: MigraineAttack | null;
  presetDate?: string;
}

interface AppContextValue {
  isReady: boolean;
  isDemoMode: boolean;
  activePage: NavPage;
  setActivePage: (page: NavPage) => void;
  attacks: MigraineAttack[];
  medications: MedicationPreset[];
  checkIns: DailyCheckIn[];
  settings: AppSettings;
  backups: BackupMetadata[];
  draft: AttackDraft | undefined;
  appLock: AppLockConfig | undefined;
  isLocked: boolean;
  unlockApp: () => void;
  refreshData: () => Promise<void>;
  toggleDemoMode: (enable: boolean) => Promise<void>;
  // Attack actions
  addOrUpdateAttack: (attack: MigraineAttack) => Promise<{ saved: MigraineAttack; duplicatePrevented: boolean }>;
  removeAttack: (id: string) => Promise<void>;
  startOngoingAttack: (confirmOverlap?: boolean) => Promise<MigraineAttack | null>;
  endOngoingAttack: (attackId: string) => Promise<MigraineAttack | null>;
  // Check-in actions
  upsertCheckIn: (checkIn: DailyCheckIn) => Promise<void>;
  markDayMigraineFree: (dateStr: string) => Promise<void>;
  removeCheckIn: (dateStr: string) => Promise<void>;
  // Medication actions
  upsertMedication: (med: MedicationPreset) => Promise<void>;
  removeMedication: (id: string) => Promise<void>;
  // Settings / Backup / Lock
  updateSettings: (next: AppSettings, recalcSeverity?: boolean) => Promise<void>;
  saveAttackDraft: (data: Partial<MigraineAttack>) => Promise<void>;
  clearAttackDraft: () => Promise<void>;
  addBackupRecord: (meta: BackupMetadata) => Promise<void>;
  updateAppLock: (config: AppLockConfig) => Promise<void>;
  // Global UI state
  selectedYear: number;
  setSelectedYear: (year: number) => void;
  selectedMonth: number; // 0-11
  setSelectedMonth: (month: number) => void;
  attackModal: AttackModalState;
  openLogAttack: (opts?: { mode?: 'quick' | 'full'; editingAttack?: MigraineAttack | null; presetDate?: string }) => void;
  closeLogAttack: () => void;
  checkInModalDate: string | null;
  openCheckInModal: (dateStr?: string) => void;
  closeCheckInModal: () => void;
  viewingAttack: MigraineAttack | null;
  setViewingAttack: (attack: MigraineAttack | null) => void;
  toasts: ToastItem[];
  showToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  isOnline: boolean;
  ongoingAttacks: MigraineAttack[];
}

const AppContext = createContext<AppContextValue | null>(null);

function resolveTheme(theme: AppSettings['theme']): 'light' | 'dark' | 'extra-dim' {
  if (theme === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }
  return theme;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isReady, setIsReady] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [attacks, setAttacks] = useState<MigraineAttack[]>([]);
  const [medications, setMedications] = useState<MedicationPreset[]>([]);
  const [checkIns, setCheckIns] = useState<DailyCheckIn[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => createDefaultSettings());
  const [backups, setBackups] = useState<BackupMetadata[]>([]);
  const [draft, setDraft] = useState<AttackDraft | undefined>(undefined);
  const [appLock, setAppLock] = useState<AppLockConfig | undefined>(undefined);
  const [isLocked, setIsLocked] = useState(false);

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());

  const [attackModal, setAttackModal] = useState<AttackModalState>({
    isOpen: false,
    mode: 'full',
    editingAttack: null,
  });
  const [checkInModalDate, setCheckInModalDate] = useState<string | null>(null);
  const [viewingAttack, setViewingAttack] = useState<MigraineAttack | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const initializedRef = useRef(false);

  const showToast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = generateId();
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sync theme & text size to <html>
  useEffect(() => {
    const apply = () => {
      const resolved = resolveTheme(settings.theme);
      document.documentElement.setAttribute('data-theme', resolved);
      document.documentElement.setAttribute('data-text-size', settings.textSize);
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', resolved === 'light' ? '#102A43' : resolved === 'dark' ? '#0B131D' : '#090A0C');
      }
    };
    apply();
    if (settings.theme === 'system' && window.matchMedia) {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => apply();
      mql.addEventListener('change', handler);
      return () => mql.removeEventListener('change', handler);
    }
    return undefined;
  }, [settings.theme, settings.textSize]);

  // Online / offline indicator
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const refreshData = useCallback(async () => {
    await initializeDatabaseDefaults();
    const [nextAttacks, nextMeds, nextCheckIns, nextSettings, nextBackups, nextDraft, nextLock] = await Promise.all([
      getAllAttacks(),
      getAllMedications(),
      getAllCheckIns(),
      getSettings(),
      getAllBackups(),
      getDraft(),
      getAppLock(),
    ]);
    setAttacks(nextAttacks);
    setMedications(nextMeds);
    setCheckIns(nextCheckIns);
    setSettings(nextSettings);
    setBackups(nextBackups);
    setDraft(nextDraft);
    setAppLock(nextLock);
    return;
  }, []);

  // Initial load
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    (async () => {
      try {
        setActiveDbMode(false);
        await initializeDatabaseDefaults();
        const lock = await getAppLock();
        setAppLock(lock);
        if (lock?.enabled) {
          setIsLocked(true);
        }
        await refreshData();
      } catch (err) {
        console.error('Database init error:', err);
        showToast('Could not initialize local database. Check browser storage permissions.', 'error');
      } finally {
        setIsReady(true);
      }
    })();
  }, [refreshData, showToast]);

  const toggleDemoMode = useCallback(
    async (enable: boolean) => {
      await closeActiveDb();
      setActiveDbMode(enable);
      await initializeDatabaseDefaults();

      if (enable) {
        const existing = await getAllAttacks();
        if (existing.length === 0) {
          const demoYear = new Date().getFullYear();
          const demo = buildDemoDataset(demoYear);
          for (const a of demo.attacks) {
            await dbSaveAttack(a);
          }
          for (const m of demo.medications) {
            await dbSaveMedication(m);
          }
          for (const c of demo.checkIns) {
            await dbSaveCheckIn(c);
          }
        }
        setIsDemoMode(true);
        showToast('Demonstration Mode active — all sample entries are fictional and isolated from your real diary.', 'info');
      } else {
        setIsDemoMode(false);
        showToast('Exited Demonstration Mode. Back to your personal migraine diary.', 'success');
      }
      setViewingAttack(null);
      await refreshData();
    },
    [refreshData, showToast],
  );

  const addOrUpdateAttack = useCallback(
    async (attack: MigraineAttack) => {
      const normalizedSeverity = classifySeverity(
        attack.painPeak ?? attack.painOnset,
        settings.severityThresholds,
        attack.severityOverride,
      );
      const next: MigraineAttack = {
        ...attack,
        severity: normalizedSeverity,
        updatedAt: new Date().toISOString(),
      };
      const result = await dbSaveAttack(next);
      await refreshData();
      return result;
    },
    [refreshData, settings.severityThresholds],
  );

  const removeAttack = useCallback(
    async (id: string) => {
      await dbDeleteAttack(id);
      if (viewingAttack?.id === id) setViewingAttack(null);
      await refreshData();
      showToast('Attack record deleted.', 'info');
    },
    [refreshData, showToast, viewingAttack],
  );

  const ongoingAttacks = useMemo(() => attacks.filter((a) => a.isOngoing), [attacks]);

  const startOngoingAttack = useCallback(async () => {
    const startDate = todayDateString();
    const startTime = nowTimeString();
    const startTimestamp = parseLocalDateTime(startDate, startTime);
    const nowIso = new Date().toISOString();
    const code = generateAttackCode(
      startDate,
      attacks.map((a) => a.code),
    );
    const newAttack: MigraineAttack = {
      id: generateId(),
      code,
      startDate,
      startTime,
      endDate: '',
      endTime: '',
      startTimestamp,
      endTimestamp: null,
      durationMinutes: null,
      durationIsManual: false,
      isOngoing: true,
      isEstimated: false,
      timeZone: settings.timeZone,
      location: '',
      painOnset: null,
      painPeak: null,
      painAfterTreatment: null,
      severityOverride: null,
      severity: 'unrated',
      symptoms: [],
      symptomsRemarks: '',
      possibleTriggers: [],
      medications: [],
      reliefOutcome: null,
      reliefMethods: [],
      reliefRemarks: '',
      functionalImpairment: {
        impacts: [],
        workHoursMissed: null,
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
        isProstrating: null,
        isCompletelyProstrating: null,
        requiredStoppingActivities: false,
        requiredLyingDown: false,
        ordinaryActivitiesImpossible: false,
        incapacitationDurationMinutes: null,
        remarks: '',
      },
      remarks: '',
      recovery: {
        symptoms: [],
        recoveryDurationMinutes: null,
        resumedNormalDate: '',
        resumedNormalTime: '',
        remarks: '',
      },
      isIncomplete: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      clientRequestId: generateId(),
    };

    const { saved } = await dbSaveAttack(newAttack);
    await refreshData();
    showToast(`Attack timer started (${saved.code}).`, 'success');
    return saved;
  }, [attacks, refreshData, settings.timeZone, showToast]);

  const endOngoingAttack = useCallback(
    async (attackId: string) => {
      const target = attacks.find((a) => a.id === attackId);
      if (!target) return null;
      const endDate = todayDateString();
      const endTime = nowTimeString();
      const endTimestamp = Math.max(target.startTimestamp, parseLocalDateTime(endDate, endTime));
      const durationMinutes = calculateMinutesBetween(target.startTimestamp, endTimestamp);
      const updated: MigraineAttack = {
        ...target,
        endDate,
        endTime,
        endTimestamp,
        durationMinutes,
        isOngoing: false,
        updatedAt: new Date().toISOString(),
      };
      const { saved } = await dbSaveAttack(updated);
      await refreshData();
      showToast('Ongoing attack ended. You can now add remaining details.', 'success');
      return saved;
    },
    [attacks, refreshData, showToast],
  );

  const upsertCheckIn = useCallback(
    async (checkIn: DailyCheckIn) => {
      await dbSaveCheckIn({ ...checkIn, updatedAt: new Date().toISOString() });
      await refreshData();
    },
    [refreshData],
  );

  const markDayMigraineFree = useCallback(
    async (dateStr: string) => {
      const existing = checkIns.find((c) => c.date === dateStr);
      const nowIso = new Date().toISOString();
      const next: DailyCheckIn = existing
        ? { ...existing, confirmedMigraineFree: true, migraineOccurred: false, updatedAt: nowIso }
        : {
            date: dateStr,
            sleepHours: null,
            sleepQuality: null,
            stressLevel: null,
            hydrationLevel: null,
            caffeineIntake: '',
            preventiveMedTaken: null,
            migraineOccurred: false,
            confirmedMigraineFree: true,
            remarks: '',
            createdAt: nowIso,
            updatedAt: nowIso,
          };
      await dbSaveCheckIn(next);
      await refreshData();
      showToast('Marked as confirmed migraine-free day.', 'success');
    },
    [checkIns, refreshData, showToast],
  );

  const removeCheckIn = useCallback(
    async (dateStr: string) => {
      await dbDeleteCheckIn(dateStr);
      await refreshData();
      showToast('Daily check-in removed.', 'info');
    },
    [refreshData, showToast],
  );

  const upsertMedication = useCallback(
    async (med: MedicationPreset) => {
      await dbSaveMedication({ ...med, updatedAt: new Date().toISOString() });
      await refreshData();
    },
    [refreshData],
  );

  const removeMedication = useCallback(
    async (id: string) => {
      await dbDeleteMedication(id);
      await refreshData();
      showToast('Medication removed from list.', 'info');
    },
    [refreshData, showToast],
  );

  const updateSettings = useCallback(
    async (next: AppSettings, recalcSeverity = false) => {
      await dbSaveSettings(next);
      if (recalcSeverity) {
        await recalculateAllSeverities(next);
      }
      await refreshData();
    },
    [refreshData],
  );

  const saveAttackDraft = useCallback(async (data: Partial<MigraineAttack>) => {
    await dbSaveDraft(data);
    setDraft({ id: 'active-draft', savedAt: new Date().toISOString(), data });
  }, []);

  const clearAttackDraft = useCallback(async () => {
    await dbClearDraft();
    setDraft(undefined);
  }, []);

  const addBackupRecord = useCallback(
    async (meta: BackupMetadata) => {
      await dbRecordBackupMetadata(meta);
      await refreshData();
    },
    [refreshData],
  );

  const updateAppLock = useCallback(
    async (config: AppLockConfig) => {
      await dbSaveAppLock(config);
      setAppLock(config);
      if (!config.enabled) setIsLocked(false);
    },
    [],
  );

  const openLogAttack = useCallback(
    (opts?: { mode?: 'quick' | 'full'; editingAttack?: MigraineAttack | null; presetDate?: string }) => {
      setAttackModal({
        isOpen: true,
        mode: opts?.mode ?? 'full',
        editingAttack: opts?.editingAttack ?? null,
        presetDate: opts?.presetDate,
      });
    },
    [],
  );

  const closeLogAttack = useCallback(() => {
    setAttackModal((prev) => ({ ...prev, isOpen: false, editingAttack: null, presetDate: undefined }));
  }, []);

  const openCheckInModal = useCallback((dateStr?: string) => {
    setCheckInModalDate(dateStr ?? todayDateString());
  }, []);

  const closeCheckInModal = useCallback(() => {
    setCheckInModalDate(null);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      isReady,
      isDemoMode,
      activePage,
      setActivePage,
      attacks,
      medications,
      checkIns,
      settings,
      backups,
      draft,
      appLock,
      isLocked,
      unlockApp: () => setIsLocked(false),
      refreshData,
      toggleDemoMode,
      addOrUpdateAttack,
      removeAttack,
      startOngoingAttack,
      endOngoingAttack,
      upsertCheckIn,
      markDayMigraineFree,
      removeCheckIn,
      upsertMedication,
      removeMedication,
      updateSettings,
      saveAttackDraft,
      clearAttackDraft,
      addBackupRecord,
      updateAppLock,
      selectedYear,
      setSelectedYear,
      selectedMonth,
      setSelectedMonth,
      attackModal,
      openLogAttack,
      closeLogAttack,
      checkInModalDate,
      openCheckInModal,
      closeCheckInModal,
      viewingAttack,
      setViewingAttack,
      toasts,
      showToast,
      dismissToast,
      isOnline,
      ongoingAttacks,
    }),
    [
      isReady,
      isDemoMode,
      activePage,
      attacks,
      medications,
      checkIns,
      settings,
      backups,
      draft,
      appLock,
      isLocked,
      refreshData,
      toggleDemoMode,
      addOrUpdateAttack,
      removeAttack,
      startOngoingAttack,
      endOngoingAttack,
      upsertCheckIn,
      markDayMigraineFree,
      removeCheckIn,
      upsertMedication,
      removeMedication,
      updateSettings,
      saveAttackDraft,
      clearAttackDraft,
      addBackupRecord,
      updateAppLock,
      selectedYear,
      selectedMonth,
      attackModal,
      openLogAttack,
      closeLogAttack,
      checkInModalDate,
      openCheckInModal,
      closeCheckInModal,
      viewingAttack,
      toasts,
      showToast,
      dismissToast,
      isOnline,
      ongoingAttacks,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
