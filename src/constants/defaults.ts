import type { AppSettings, MedicationPreset, ReliefOutcome } from '../types/models';

export const APP_NAME = 'Migraine Diary';
export const APP_TAGLINE = 'Track your attacks. Understand your patterns.';
export const APP_VERSION = '1.3.0';
export const DB_SCHEMA_VERSION = 1;
export const REPORT_FOOTER_TEXT =
  'Patient-reported migraine diary. This report is not an independent medical diagnosis or disability determination.';

export const DEFAULT_SYMPTOMS: string[] = [
  'Throbbing headache',
  'Pulsating headache',
  'One-sided headache',
  'Pain on both sides of the head',
  'Pain behind the eyes',
  'Head pressure',
  'Nausea',
  'Vomiting',
  'Dizziness',
  'Vertigo',
  'Light sensitivity',
  'Sound sensitivity',
  'Smell sensitivity',
  'Blurred vision',
  'Visual aura',
  'Flashing lights',
  'Blind spots',
  'Neck pain',
  'Fatigue',
  'Brain fog',
  'Difficulty concentrating',
  'Weakness',
  'Other symptoms',
];

export const DEFAULT_POSSIBLE_TRIGGERS: string[] = [
  'Stress',
  'Anxiety',
  'Lack of sleep',
  'Interrupted sleep',
  'Excessive sleep',
  'Dehydration',
  'Skipped meals',
  'Caffeine',
  'Caffeine withdrawal',
  'Bright sunlight',
  'LED lighting',
  'Computer screens',
  'Strong fragrances',
  'Perfume or cologne',
  'Loud noises',
  'Crowded environments',
  'Weather changes',
  'Physical exertion',
  'Sinus symptoms',
  'Certain foods',
  'Unknown trigger',
  'Other possible triggers',
];

export const RELIEF_METHODS: string[] = [
  'Rest',
  'Sleep',
  'Lying down',
  'Dark and quiet room',
  'Eye mask',
  'Cold compress',
  'Hydration',
  'Avoiding noise',
  'Avoiding screens',
  'Other methods',
];

export const FUNCTIONAL_IMPACTS: string[] = [
  'Continued normal activities',
  'Continued activities with difficulty',
  'Reduced productivity',
  'Needed to take a break',
  'Had to stop working',
  'Unable to concentrate',
  'Unable to use a computer',
  'Unable to drive safely',
  'Unable to perform household activities',
  'Unable to attend school',
  'Unable to study',
  'Unable to perform military duties',
  'Needed to lie down',
  'Needed a dark and quiet room',
  'Needed assistance from another person',
  'Sent home from work',
  'Missed work entirely',
  'Canceled personal activities',
  'Other limitations',
];

export const RECOVERY_SYMPTOMS: string[] = [
  'Next-day fatigue',
  'Brain fog',
  'Lingering headache',
  'Continued light sensitivity',
  'Difficulty concentrating',
  'Reduced productivity',
];

export const PAIN_DESCRIPTIONS: Record<number, string> = {
  1: 'Very mild',
  2: 'Mild',
  3: 'Noticeable',
  4: 'Moderate discomfort',
  5: 'Distracting',
  6: 'Moderately strong',
  7: 'Strong pain',
  8: 'Prostrating pain',
  9: 'Very strong prostrating pain',
  10: 'Extreme / worst imaginable',
};

export const RELIEF_LABELS: Record<ReliefOutcome, string> = {
  complete: 'Complete relief',
  significant: 'Significant relief',
  partial: 'Partial relief',
  temporary: 'Temporary relief',
  none: 'No relief',
  worsened: 'Symptoms worsened',
  not_evaluated: 'Not yet evaluated',
  no_medication: 'No medication taken',
};

export const MEDICATION_UNITS: string[] = ['mg', 'mcg', 'g', 'mL', 'tablet(s)', 'spray', 'injection', 'other'];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONTH_SHORT_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const WEEKDAY_SHORT_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function createDefaultMedicationPresets(): MedicationPreset[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'preset-ubrelvy',
      name: 'Ubrelvy',
      defaultDosage: '50',
      defaultUnit: 'mg',
      category: 'rescue',
      prescribedFrequency: 'As needed',
      startDate: '',
      discontinuationDate: '',
      prescribingProvider: '',
      status: 'active',
      notes: '',
      isBuiltIn: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'preset-nurtec',
      name: 'Nurtec ODT',
      defaultDosage: '75',
      defaultUnit: 'mg',
      category: 'rescue',
      prescribedFrequency: 'As needed',
      startDate: '',
      discontinuationDate: '',
      prescribingProvider: '',
      status: 'active',
      notes: '',
      isBuiltIn: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'preset-zavzpret',
      name: 'Zavzpret',
      defaultDosage: '10',
      defaultUnit: 'mg',
      category: 'rescue',
      prescribedFrequency: 'As needed (nasal spray)',
      startDate: '',
      discontinuationDate: '',
      prescribingProvider: '',
      status: 'active',
      notes: '',
      isBuiltIn: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'preset-topamax',
      name: 'Topamax',
      defaultDosage: '',
      defaultUnit: 'mg',
      category: 'preventive',
      prescribedFrequency: 'Daily as prescribed',
      startDate: '',
      discontinuationDate: '',
      prescribingProvider: '',
      status: 'active',
      notes: '',
      isBuiltIn: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'preset-emgality',
      name: 'Emgality',
      defaultDosage: '120',
      defaultUnit: 'mg',
      category: 'preventive',
      prescribedFrequency: 'Monthly injection',
      startDate: '',
      discontinuationDate: '',
      prescribingProvider: '',
      status: 'active',
      notes: '',
      isBuiltIn: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'preset-acetaminophen',
      name: 'Acetaminophen',
      defaultDosage: '500',
      defaultUnit: 'mg',
      category: 'rescue',
      prescribedFrequency: 'As needed',
      startDate: '',
      discontinuationDate: '',
      prescribingProvider: '',
      status: 'active',
      notes: '',
      isBuiltIn: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'preset-ibuprofen',
      name: 'Ibuprofen',
      defaultDosage: '400',
      defaultUnit: 'mg',
      category: 'rescue',
      prescribedFrequency: 'As needed',
      startDate: '',
      discontinuationDate: '',
      prescribingProvider: '',
      status: 'active',
      notes: '',
      isBuiltIn: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createDefaultSettings(): AppSettings {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  return {
    id: 'app-settings',
    patientProfile: {
      fullName: '',
      dateOfBirth: '',
      healthcareProvider: '',
      notes: '',
    },
    theme: 'light',
    textSize: 'normal',
    dateFormat: 'MM/DD/YYYY',
    timeFormat: '12h',
    timeZone: tz,
    severityThresholds: {
      manageableMax: 2,
      mildMax: 5,
      moderateMax: 7,
    },
    customSymptoms: [],
    customTriggers: [],
    reminders: {
      dailyCheckInEnabled: false,
      dailyCheckInTime: '20:00',
      ongoingAttackEnabled: false,
      medicationReliefEnabled: false,
      recoveryRemarksEnabled: false,
      weeklyReviewEnabled: false,
      monthlyReportEnabled: false,
      monthlyBackupEnabled: false,
    },
    defaultReportFormat: 'pdf',
    schemaVersion: DB_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  };
}
