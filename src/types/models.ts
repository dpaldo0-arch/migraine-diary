export type ThemeMode = 'light' | 'dark' | 'system' | 'extra-dim';
export type TextSize = 'normal' | 'large' | 'xlarge';
export type DateFormat = 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';
export type TimeFormat = '12h' | '24h';
export type SeverityLevel = 'manageable' | 'mild' | 'moderate' | 'prostrating' | 'unrated';
export type TriState = 'yes' | 'no' | 'unsure';
export type ReliefOutcome =
  | 'complete'
  | 'significant'
  | 'partial'
  | 'temporary'
  | 'none'
  | 'worsened'
  | 'not_evaluated'
  | 'no_medication';

export type NavPage =
  | 'dashboard'
  | 'calendar'
  | 'diary'
  | 'medications'
  | 'analytics'
  | 'reports'
  | 'settings';

export interface MedicationEntry {
  id: string;
  presetId?: string;
  name: string;
  category: 'preventive' | 'rescue';
  dosage: string;
  unit: string;
  dateTaken: string; // YYYY-MM-DD
  timeTaken: string; // HH:mm
  painBefore: number | null; // 1-10
  painAfter: number | null; // 1-10
  timeUntilReliefMinutes: number | null;
  durationOfReliefMinutes: number | null;
  sideEffects: string;
  remarks: string;
}

export interface FunctionalImpairment {
  impacts: string[];
  workHoursMissed: number | null;
  schoolHoursMissed: number | null;
  activitiesCanceled: string;
  assistanceReceived: string;
  supervisorNotified: boolean;
  medicalAppointmentsMissed: string;
  urgentCareOrEdVisit: boolean;
  urgentCareNotes: string;
  remarks: string;
}

export interface ProstratingDoc {
  isProstrating: TriState | null;
  isCompletelyProstrating: TriState | null;
  requiredStoppingActivities: boolean;
  requiredLyingDown: boolean;
  ordinaryActivitiesImpossible: boolean;
  incapacitationDurationMinutes: number | null;
  remarks: string;
}

export interface RecoveryInfo {
  symptoms: string[];
  recoveryDurationMinutes: number | null;
  resumedNormalDate: string; // YYYY-MM-DD or ''
  resumedNormalTime: string; // HH:mm or ''
  remarks: string;
}

export interface MigraineAttack {
  id: string;
  code: string; // e.g. ATK-2026-0001
  startDate: string; // YYYY-MM-DD (local date)
  startTime: string; // HH:mm
  endDate: string; // YYYY-MM-DD or ''
  endTime: string; // HH:mm or ''
  startTimestamp: number; // epoch ms
  endTimestamp: number | null; // epoch ms or null if ongoing/unknown
  durationMinutes: number | null; // calculated or manual override
  durationIsManual: boolean;
  isOngoing: boolean;
  isEstimated: boolean;
  timeZone: string;
  location: string;
  painOnset: number | null; // 1-10
  painPeak: number | null; // 1-10
  painAfterTreatment: number | null; // 1-10
  severityOverride: SeverityLevel | null;
  severity: SeverityLevel;
  symptoms: string[];
  symptomsRemarks: string;
  possibleTriggers: string[];
  medications: MedicationEntry[];
  reliefOutcome: ReliefOutcome | null;
  reliefMethods: string[];
  reliefRemarks: string;
  functionalImpairment: FunctionalImpairment;
  prostrating: ProstratingDoc;
  remarks: string;
  recovery: RecoveryInfo;
  isIncomplete: boolean;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  clientRequestId?: string; // duplicate save prevention
}

export interface MedicationPreset {
  id: string;
  name: string;
  defaultDosage: string;
  defaultUnit: string;
  category: 'preventive' | 'rescue';
  prescribedFrequency: string;
  startDate: string;
  discontinuationDate: string;
  prescribingProvider: string;
  status: 'active' | 'discontinued';
  notes: string;
  isBuiltIn?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DailyCheckIn {
  date: string; // YYYY-MM-DD (primary key)
  sleepHours: number | null;
  sleepQuality: 'poor' | 'fair' | 'good' | 'excellent' | null;
  stressLevel: 'low' | 'moderate' | 'high' | null;
  hydrationLevel: 'low' | 'adequate' | 'high' | null;
  caffeineIntake: string;
  preventiveMedTaken: boolean | null;
  migraineOccurred: boolean | null;
  confirmedMigraineFree: boolean;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface PatientProfile {
  fullName: string;
  dateOfBirth: string;
  healthcareProvider: string;
  notes: string;
}

export interface SeverityThresholds {
  manageableMax: number; // default 2 (1-2)
  mildMax: number; // default 5 (3-5)
  moderateMax: number; // default 7 (6-7), prostrating is 8-10
}

export interface ReminderSettings {
  dailyCheckInEnabled: boolean;
  dailyCheckInTime: string; // HH:mm
  ongoingAttackEnabled: boolean;
  medicationReliefEnabled: boolean;
  recoveryRemarksEnabled: boolean;
  weeklyReviewEnabled: boolean;
  monthlyReportEnabled: boolean;
  monthlyBackupEnabled: boolean;
}

export interface AppSettings {
  id: 'app-settings';
  patientProfile: PatientProfile;
  theme: ThemeMode;
  textSize: TextSize;
  dateFormat: DateFormat;
  timeFormat: TimeFormat;
  timeZone: string;
  severityThresholds: SeverityThresholds;
  customSymptoms: string[];
  customTriggers: string[];
  reminders: ReminderSettings;
  defaultReportFormat: 'pdf' | 'csv' | 'json';
  schemaVersion: number;
  updatedAt: string;
}

export interface AppLockConfig {
  id: 'app-lock';
  enabled: boolean;
  saltHex: string;
  hashHex: string;
  iterations: number;
  updatedAt: string;
}

export interface BackupMetadata {
  id: string;
  createdAt: string;
  attackCount: number;
  medicationCount: number;
  checkInCount: number;
  encrypted: boolean;
  format: 'json' | 'csv' | 'pdf';
  filename: string;
}

export interface BackupBundle {
  appName: 'Migraine Diary';
  schemaVersion: number;
  exportedAt: string;
  encrypted: false;
  data: {
    attacks: MigraineAttack[];
    medications: MedicationPreset[];
    dailyCheckIns: DailyCheckIn[];
    settings: AppSettings;
  };
}

export interface EncryptedBackupEnvelope {
  appName: 'Migraine Diary';
  schemaVersion: number;
  exportedAt: string;
  encrypted: true;
  algorithm: 'AES-GCM-256';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
}

export interface AttackDraft {
  id: 'active-draft';
  savedAt: string;
  data: Partial<MigraineAttack>;
}

export interface PeriodStats {
  totalAttacks: number;
  migraineDays: number;
  confirmedMigraineFreeDays: number;
  unrecordedDays: number;
  totalDaysInPeriod: number;
  manageableCount: number;
  mildCount: number;
  moderateCount: number;
  prostratingCount: number;
  unratedCount: number;
  ongoingCount: number;
  avgPain: number | null;
  painSampleCount: number;
  avgDurationMinutes: number | null;
  durationSampleCount: number;
  totalMigraineMinutes: number; // merged, non-overlapping within period
  workHoursMissed: number;
  schoolHoursMissed: number;
  medicationUsesCount: number;
  medicationUseDays: number;
  topSymptoms: Array<{ name: string; count: number }>;
  topTriggers: Array<{ name: string; count: number }>;
  topMedications: Array<{ name: string; count: number; days: number }>;
  reliefBreakdown: Record<ReliefOutcome, number>;
}
