import { describe, expect, it } from 'vitest';
import {
  calculateMedicationStats,
  calculateMonthStats,
  calculateYearStats,
  classifySeverity,
  getAttackDates,
  getDayOfWeekDistribution,
  getDaySummary,
  getTimeOfDayDistribution,
  sumMergedIntervalMinutes,
} from '../utils/calculations';
import { calculateMinutesBetween, isLeapYear, parseLocalDateTime } from '../utils/dateTime';
import { buildAttacksCsv } from '../utils/export';
import { buildDemoDataset } from '../data/demoData';
import type { DailyCheckIn, MigraineAttack } from '../types/models';

function makeAttack(overrides: Partial<MigraineAttack>): MigraineAttack {
  const startDate = overrides.startDate ?? '2026-03-10';
  const startTime = overrides.startTime ?? '08:00';
  const endDate = overrides.endDate ?? startDate;
  const endTime = overrides.endTime ?? '12:00';
  const startTimestamp = overrides.startTimestamp ?? parseLocalDateTime(startDate, startTime);
  const endTimestamp = overrides.endTimestamp !== undefined ? overrides.endTimestamp : parseLocalDateTime(endDate, endTime);
  const durationMinutes =
    overrides.durationMinutes !== undefined
      ? overrides.durationMinutes
      : calculateMinutesBetween(startTimestamp, endTimestamp);
  const painPeak = overrides.painPeak !== undefined ? overrides.painPeak : 5;

  return {
    id: overrides.id ?? 'atk-1',
    code: overrides.code ?? 'ATK-2026-0001',
    startDate,
    startTime,
    endDate,
    endTime,
    startTimestamp,
    endTimestamp,
    durationMinutes,
    durationIsManual: false,
    isOngoing: false,
    isEstimated: false,
    timeZone: 'UTC',
    location: '',
    painOnset: painPeak,
    painPeak,
    painAfterTreatment: null,
    severityOverride: null,
    severity: classifySeverity(painPeak),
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
    isIncomplete: false,
    createdAt: '2026-03-10T08:00:00Z',
    updatedAt: '2026-03-10T08:00:00Z',
    ...overrides,
  };
}

describe('Severity classification & leap years', () => {
  it('classifies default thresholds 1-5 manageable, 6-7 moderate, 8-10 severe, null unrated', () => {
    expect(classifySeverity(1)).toBe('manageable');
    expect(classifySeverity(5)).toBe('manageable');
    expect(classifySeverity(6)).toBe('moderate');
    expect(classifySeverity(7)).toBe('moderate');
    expect(classifySeverity(8)).toBe('severe');
    expect(classifySeverity(10)).toBe('severe');
    expect(classifySeverity(null)).toBe('unrated');
  });

  it('supports custom thresholds, manual overrides, and legacy mild/prostrating mapping', () => {
    expect(classifySeverity(4, { manageableMax: 3, moderateMax: 6 })).toBe('moderate');
    expect(classifySeverity(9, { manageableMax: 5, moderateMax: 7 }, 'manageable')).toBe('manageable');
    expect(classifySeverity(5, { manageableMax: 5, moderateMax: 7 }, 'mild')).toBe('manageable');
    expect(classifySeverity(5, { manageableMax: 5, moderateMax: 7 }, 'prostrating')).toBe('severe');
  });

  it('detects leap years accurately', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
  });
});

describe('Boundary handling & overlapping intervals', () => {
  it('handles attacks crossing midnight', () => {
    const a = makeAttack({ startDate: '2026-05-10', startTime: '22:00', endDate: '2026-05-11', endTime: '04:00' });
    expect(getAttackDates(a)).toEqual(['2026-05-10', '2026-05-11']);
    expect(a.durationMinutes).toBe(360);
  });

  it('handles attacks ending strictly at 00:00 without spilling phantom next day', () => {
    const a = makeAttack({ startDate: '2026-05-10', startTime: '20:00', endDate: '2026-05-11', endTime: '00:00' });
    expect(getAttackDates(a)).toEqual(['2026-05-10']);
  });

  it('merges overlapping migraine intervals without double-counting hours', () => {
    const s1 = parseLocalDateTime('2026-03-01', '08:00');
    const e1 = parseLocalDateTime('2026-03-01', '12:00'); // 4h
    const s2 = parseLocalDateTime('2026-03-01', '10:00');
    const e2 = parseLocalDateTime('2026-03-01', '14:00'); // overlaps 2h
    expect(sumMergedIntervalMinutes([[s1, e1], [s2, e2]])).toBe(360); // 6h, not 8h
  });

  it('allocates migraine hours accurately across month boundaries', () => {
    const crossing = makeAttack({ startDate: '2026-01-31', startTime: '20:00', endDate: '2026-02-01', endTime: '06:00' });
    const jan = calculateMonthStats([crossing], [], 2026, 0);
    const feb = calculateMonthStats([crossing], [], 2026, 1);
    expect(jan.totalMigraineMinutes).toBeCloseTo(240, 1); // 4h in Jan
    expect(feb.totalMigraineMinutes).toBeCloseTo(360, 1); // 6h in Feb
    expect(jan.migraineDays).toBe(1);
    expect(feb.migraineDays).toBe(1);
  });

  it('allocates attacks crossing year boundaries correctly', () => {
    const nye = makeAttack({ startDate: '2026-12-31', startTime: '21:00', endDate: '2027-01-01', endTime: '05:00' });
    const y2026 = calculateYearStats([nye], [], 2026);
    const y2027 = calculateYearStats([nye], [], 2027);
    expect(y2026.totalMigraineMinutes).toBeCloseTo(180, 1); // 3h
    expect(y2027.totalMigraineMinutes).toBeCloseTo(300, 1); // 5h
  });
});

describe('Medical statistics accuracy', () => {
  it('separates multiple attacks on one day from unique migraine days and tracks prostrating separately', () => {
    const a1 = makeAttack({ id: '1', startDate: '2026-02-14', startTime: '08:00', endTime: '11:00', painPeak: 4 });
    const a2 = makeAttack({
      id: '2',
      startDate: '2026-02-14',
      startTime: '16:00',
      endTime: '20:00',
      painPeak: 9,
      prostrating: {
        isProstrating: 'yes',
        isCompletelyProstrating: null,
        requiredStoppingActivities: true,
        requiredLyingDown: true,
        ordinaryActivitiesImpossible: true,
        incapacitationDurationMinutes: 180,
        remarks: '',
      },
    });
    const stats = calculateMonthStats([a1, a2], [], 2026, 1);
    expect(stats.totalAttacks).toBe(2);
    expect(stats.migraineDays).toBe(1);
    expect(stats.manageableCount).toBe(1);
    expect(stats.severeCount).toBe(1);
    expect(stats.prostratingCount).toBe(1);
    // Highest severity stays 'severe' and prostrating flag is separate
    const day = getDaySummary('2026-02-14', [a1, a2], []);
    expect(day.highestSeverity).toBe('severe');
    expect(day.attacks.length).toBe(2);
    expect(day.hasProstrating).toBe(true);
  });

  it('never counts unrecorded days as confirmed migraine-free days', () => {
    const checkIns: DailyCheckIn[] = [
      {
        date: '2026-04-01',
        sleepHours: 8,
        sleepQuality: 'good',
        stressLevel: 'low',
        hydrationLevel: 'adequate',
        caffeineIntake: '',
        preventiveMedTaken: true,
        migraineOccurred: false,
        confirmedMigraineFree: true,
        remarks: '',
        createdAt: '',
        updatedAt: '',
      },
      {
        date: '2026-04-02', // attack occurred on this day -> must NOT count as free!
        sleepHours: 6,
        sleepQuality: 'poor',
        stressLevel: 'high',
        hydrationLevel: 'low',
        caffeineIntake: '',
        preventiveMedTaken: false,
        migraineOccurred: false,
        confirmedMigraineFree: true,
        remarks: '',
        createdAt: '',
        updatedAt: '',
      },
    ];
    const attack = makeAttack({ startDate: '2026-04-02', startTime: '10:00', endTime: '14:00' });
    const stats = calculateMonthStats([attack], checkIns, 2026, 3);
    expect(stats.totalDaysInPeriod).toBe(30);
    expect(stats.migraineDays).toBe(1);
    expect(stats.confirmedMigraineFreeDays).toBe(1);
    expect(stats.unrecordedDays).toBe(28);
  });

  it('excludes missing pain scores and unknown durations from averages', () => {
    const a1 = makeAttack({ id: '1', painOnset: 6, painPeak: 6, durationMinutes: 120 });
    const a2 = makeAttack({ id: '2', painOnset: null, painPeak: null, endTimestamp: null, durationMinutes: null });
    const a3 = makeAttack({ id: '3', painOnset: 10, painPeak: 10, durationMinutes: 240 });
    const stats = calculateMonthStats([a1, a2, a3], [], 2026, 2);
    expect(stats.avgPain).toBe(8);
    expect(stats.painSampleCount).toBe(2);
    expect(stats.avgDurationMinutes).toBe(180);
    expect(stats.durationSampleCount).toBe(2);
  });

  it('computes annual averages from individual records, NOT averaged monthly averages', () => {
    const attacks = [
      makeAttack({ id: '1', startDate: '2026-01-05', painPeak: 2 }),
      makeAttack({ id: '2', startDate: '2026-02-05', painPeak: 8 }),
      makeAttack({ id: '3', startDate: '2026-02-10', painPeak: 8 }),
      makeAttack({ id: '4', startDate: '2026-02-15', painPeak: 8 }),
    ];
    // Average of monthly averages would be (2 + 8)/2 = 5.0
    // True record-level average is (2 + 8 + 8 + 8)/4 = 6.5
    const annual = calculateYearStats(attacks, [], 2026);
    expect(annual.avgPain).toBe(6.5);
    expect(annual.painSampleCount).toBe(4);
  });

  it('tracks medication effectiveness without treating missing relief as success', () => {
    const a1 = makeAttack({
      id: '1',
      reliefOutcome: null,
      medications: [{
        id: 'm1', name: 'Ubrelvy', category: 'rescue', dosage: '50', unit: 'mg',
        dateTaken: '2026-03-10', timeTaken: '08:30', painBefore: 7, painAfter: null,
        timeUntilReliefMinutes: null, durationOfReliefMinutes: null, sideEffects: '', remarks: '',
      }],
    });
    const a2 = makeAttack({
      id: '2',
      reliefOutcome: 'complete',
      medications: [{
        id: 'm2', name: 'Ubrelvy', category: 'rescue', dosage: '50', unit: 'mg',
        dateTaken: '2026-03-12', timeTaken: '09:00', painBefore: 6, painAfter: 1,
        timeUntilReliefMinutes: 60, durationOfReliefMinutes: 480, sideEffects: 'Mild nausea', remarks: '',
      }],
    });
    const stats = calculateMedicationStats([a1, a2]);
    expect(stats[0].name).toBe('Ubrelvy');
    expect(stats[0].uses).toBe(2);
    expect(stats[0].completeCount).toBe(1);
    expect(stats[0].notEvaluatedCount).toBe(1);
    expect(stats[0].avgTimeUntilReliefMinutes).toBe(60);
    expect(stats[0].sideEffects).toEqual(['Mild nausea']);
  });

  it('computes distributions and CSV export accurately from demo dataset', () => {
    const demo = buildDemoDataset(2026);
    expect(demo.attacks.length).toBeGreaterThanOrEqual(15);
    const tod = getTimeOfDayDistribution(demo.attacks);
    const dow = getDayOfWeekDistribution(demo.attacks);
    expect(tod.reduce((s, b) => s + b.count, 0)).toBe(demo.attacks.length);
    expect(dow.reduce((s, b) => s + b.count, 0)).toBe(demo.attacks.length);
    const csv = buildAttacksCsv(demo.attacks, 'MM/DD/YYYY', '12h');
    expect(csv).toContain('Attack ID');
    expect(csv).toContain('FICTIONAL SAMPLE');
  });
});
