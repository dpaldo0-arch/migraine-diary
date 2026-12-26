import type {
  DailyCheckIn,
  MigraineAttack,
  PeriodStats,
  ReliefOutcome,
  SeverityLevel,
  SeverityThresholds,
} from '../types/models';
import {
  enumerateDates,
  getDateRangeMs,
  getMonthRange,
  getYearRange,
  toLocalDateString,
} from './dateTime';

export function normalizeLegacySeverity(sev: string | null | undefined): SeverityLevel | null {
  if (!sev) return null;
  if (sev === 'severe') return 'prostrating';
  if (sev === 'manageable' || sev === 'mild' || sev === 'moderate' || sev === 'prostrating' || sev === 'unrated') {
    return sev;
  }
  return null;
}

export function classifySeverity(
  peakPain: number | null | undefined,
  thresholds: Partial<SeverityThresholds> = { manageableMax: 2, mildMax: 5, moderateMax: 7 },
  override?: SeverityLevel | string | null,
): SeverityLevel {
  const normalizedOverride = normalizeLegacySeverity(override);
  if (normalizedOverride) return normalizedOverride;
  if (peakPain === null || peakPain === undefined || Number.isNaN(peakPain)) return 'unrated';
  const moderateMax = thresholds.moderateMax ?? 7;
  const mildMax = thresholds.mildMax ?? 5;
  const manageableMax = thresholds.mildMax !== undefined ? (thresholds.manageableMax ?? 2) : 2;
  if (peakPain <= manageableMax) return 'manageable';
  if (peakPain <= mildMax) return 'mild';
  if (peakPain <= moderateMax) return 'moderate';
  return 'prostrating';
}

export function severityLabel(severity: SeverityLevel | string): string {
  switch (normalizeLegacySeverity(severity) ?? severity) {
    case 'manageable':
      return 'Manageable';
    case 'mild':
      return 'Mild';
    case 'moderate':
      return 'Moderate';
    case 'prostrating':
      return 'Prostrating';
    default:
      return 'Unrated';
  }
}

export function severitySymbol(severity: SeverityLevel | string): string {
  switch (normalizeLegacySeverity(severity) ?? severity) {
    case 'manageable':
      return 'M';
    case 'mild':
      return 'MLD';
    case 'moderate':
      return 'MOD';
    case 'prostrating':
      return 'PRO';
    default:
      return '?';
  }
}

export function severityRank(severity: SeverityLevel | string): number {
  switch (normalizeLegacySeverity(severity) ?? severity) {
    case 'prostrating':
      return 4;
    case 'moderate':
      return 3;
    case 'mild':
      return 2;
    case 'manageable':
      return 1;
    default:
      return 0;
  }
}

/**
 * Returns the effective end timestamp (epoch ms) for interval/overlap math.
 * For ongoing attacks, caps at `nowMs`. For completed attacks without endTimestamp
 * but with manual duration, adds durationMinutes to startTimestamp.
 */
export function getAttackInterval(
  attack: MigraineAttack,
  nowMs: number = Date.now(),
): { startMs: number; endMs: number | null } {
  const startMs = attack.startTimestamp;
  if (attack.endTimestamp !== null && attack.endTimestamp >= startMs) {
    return { startMs, endMs: attack.endTimestamp };
  }
  if (attack.durationMinutes !== null && attack.durationMinutes >= 0) {
    return { startMs, endMs: startMs + attack.durationMinutes * 60000 };
  }
  if (attack.isOngoing) {
    return { startMs, endMs: Math.max(startMs, nowMs) };
  }
  return { startMs, endMs: null };
}

/**
 * Returns every local calendar date (YYYY-MM-DD) touched by the attack.
 * Correctly handles attacks crossing midnight, months, and years.
 */
export function getAttackDates(attack: MigraineAttack, nowMs: number = Date.now()): string[] {
  const interval = getAttackInterval(attack, nowMs);
  if (interval.endMs === null) {
    return [attack.startDate];
  }
  const endDateObj = new Date(interval.endMs);
  // If attack ends strictly at 00:00:00.000 of the next day and started earlier,
  // don't spill a 0-minute phantom mark onto the next day.
  if (
    interval.endMs > interval.startMs &&
    endDateObj.getHours() === 0 &&
    endDateObj.getMinutes() === 0 &&
    endDateObj.getSeconds() === 0 &&
    endDateObj.getMilliseconds() === 0
  ) {
    endDateObj.setMilliseconds(-1);
  }
  const startDate = toLocalDateString(new Date(interval.startMs));
  const endDate = toLocalDateString(endDateObj);
  return enumerateDates(startDate, endDate);
}

export function attackOverlapsDate(attack: MigraineAttack, dateStr: string, nowMs: number = Date.now()): boolean {
  return getAttackDates(attack, nowMs).includes(dateStr);
}

export function attackOverlapsRange(
  attack: MigraineAttack,
  startDate: string,
  endDate: string,
  nowMs: number = Date.now(),
): boolean {
  const { startMs: rangeStart, endMs: rangeEnd } = getDateRangeMs(startDate, endDate);
  const { startMs, endMs } = getAttackInterval(attack, nowMs);
  if (endMs === null) {
    return attack.startDate >= startDate && attack.startDate <= endDate;
  }
  if (endMs === startMs) {
    return startMs >= rangeStart && startMs < rangeEnd;
  }
  return startMs < rangeEnd && endMs > rangeStart;
}

/**
 * Merge overlapping time intervals and sum their total duration in minutes.
 * Ensures overlapping migraine attacks are NEVER double-counted in total migraine hours.
 */
export function sumMergedIntervalMinutes(intervals: Array<[number, number]>): number {
  const valid = intervals
    .filter(([s, e]) => Number.isFinite(s) && Number.isFinite(e) && e > s)
    .sort((a, b) => a[0] - b[0]);

  if (valid.length === 0) return 0;

  let totalMs = 0;
  let [curStart, curEnd] = valid[0];

  for (let i = 1; i < valid.length; i++) {
    const [s, e] = valid[i];
    if (s <= curEnd) {
      if (e > curEnd) curEnd = e;
    } else {
      totalMs += curEnd - curStart;
      curStart = s;
      curEnd = e;
    }
  }
  totalMs += curEnd - curStart;
  return totalMs / 60000;
}

function emptyReliefBreakdown(): Record<ReliefOutcome, number> {
  return {
    complete: 0,
    significant: 0,
    partial: 0,
    temporary: 0,
    none: 0,
    worsened: 0,
    not_evaluated: 0,
    no_medication: 0,
  };
}

/**
 * Computes strictly accurate statistics over [startDate, endDate] directly from
 * individual attack records (never averaging monthly averages).
 */
export function calculatePeriodStats(
  attacks: MigraineAttack[],
  checkIns: DailyCheckIn[],
  startDate: string,
  endDate: string,
  nowMs: number = Date.now(),
): PeriodStats {
  const allPeriodDates = enumerateDates(startDate, endDate);
  const periodDateSet = new Set(allPeriodDates);
  const { startMs: rangeStart, endMs: rangeEnd } = getDateRangeMs(startDate, endDate);

  // Cap ongoing attack end calculation to period end if period is in the past
  const effectiveCapMs = Math.min(nowMs, rangeEnd);

  const overlapping = attacks.filter((a) => attackOverlapsRange(a, startDate, endDate, nowMs));

  const migraineDaySet = new Set<string>();
  const medDaySet = new Set<string>();
  const clippedIntervals: Array<[number, number]> = [];
  const symptomCounts = new Map<string, number>();
  const triggerCounts = new Map<string, number>();
  const medCounts = new Map<string, { count: number; days: Set<string> }>();
  const reliefBreakdown = emptyReliefBreakdown();

  let manageableCount = 0;
  let mildCount = 0;
  let moderateCount = 0;
  let prostratingCount = 0;
  let unratedCount = 0;
  let ongoingCount = 0;

  let painSum = 0;
  let painSampleCount = 0;
  let durationSum = 0;
  let durationSampleCount = 0;

  let workHoursMissed = 0;
  let schoolHoursMissed = 0;
  let medicationUsesCount = 0;

  for (const attack of overlapping) {
    const normalizedSev = normalizeLegacySeverity(attack.severity) ?? 'unrated';
    const isProstratingType = normalizedSev === 'prostrating' || attack.prostrating.isProstrating === 'yes';
    // Each distinct attack counts once in exactly one pain type bucket
    if (isProstratingType) prostratingCount++;
    else if (normalizedSev === 'moderate') moderateCount++;
    else if (normalizedSev === 'mild') mildCount++;
    else if (normalizedSev === 'manageable') manageableCount++;
    else unratedCount++;

    if (attack.isOngoing) ongoingCount++;

    // Pain average excludes missing scores
    const painScore = attack.painPeak ?? attack.painOnset;
    if (painScore !== null && painScore !== undefined && !Number.isNaN(painScore)) {
      painSum += painScore;
      painSampleCount++;
    }

    // Duration average excludes unknown durations
    if (attack.durationMinutes !== null && attack.durationMinutes !== undefined && attack.durationMinutes >= 0) {
      durationSum += attack.durationMinutes;
      durationSampleCount++;
    }

    // Migraine days within this period
    for (const d of getAttackDates(attack, nowMs)) {
      if (periodDateSet.has(d)) migraineDaySet.add(d);
    }

    // Non-overlapping clipped migraine hours within this period
    const interval = getAttackInterval(attack, effectiveCapMs);
    if (interval.endMs !== null && interval.endMs > interval.startMs) {
      const cs = Math.max(interval.startMs, rangeStart);
      const ce = Math.min(interval.endMs, rangeEnd);
      if (ce > cs) clippedIntervals.push([cs, ce]);
    }

    // Functional hours missed (attributed to the attack's startDate period so sums don't double-count across months)
    if (attack.startDate >= startDate && attack.startDate <= endDate) {
      if (attack.functionalImpairment.workHoursMissed && attack.functionalImpairment.workHoursMissed > 0) {
        workHoursMissed += attack.functionalImpairment.workHoursMissed;
      }
      if (attack.functionalImpairment.schoolHoursMissed && attack.functionalImpairment.schoolHoursMissed > 0) {
        schoolHoursMissed += attack.functionalImpairment.schoolHoursMissed;
      }
    }

    // Symptoms & Possible Triggers
    for (const s of attack.symptoms) {
      symptomCounts.set(s, (symptomCounts.get(s) || 0) + 1);
    }
    for (const t of attack.possibleTriggers) {
      triggerCounts.set(t, (triggerCounts.get(t) || 0) + 1);
    }

    // Medications
    for (const m of attack.medications) {
      const medDate = m.dateTaken || attack.startDate;
      if (medDate >= startDate && medDate <= endDate) {
        medicationUsesCount++;
        medDaySet.add(medDate);
        const existing = medCounts.get(m.name) || { count: 0, days: new Set<string>() };
        existing.count++;
        existing.days.add(medDate);
        medCounts.set(m.name, existing);
      }
    }

    // Relief outcome
    if (attack.reliefOutcome) {
      reliefBreakdown[attack.reliefOutcome]++;
    }
  }

  // Confirmed migraine-free days MUST be explicitly confirmed and NOT have an overlapping attack
  const confirmedFreeSet = new Set<string>();
  for (const ci of checkIns) {
    if (ci.confirmedMigraineFree && periodDateSet.has(ci.date) && !migraineDaySet.has(ci.date)) {
      confirmedFreeSet.add(ci.date);
    }
  }

  const totalDaysInPeriod = allPeriodDates.length;
  const migraineDays = migraineDaySet.size;
  const confirmedMigraineFreeDays = confirmedFreeSet.size;
  const unrecordedDays = Math.max(0, totalDaysInPeriod - migraineDays - confirmedMigraineFreeDays);

  const topSymptoms = Array.from(symptomCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const topTriggers = Array.from(triggerCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const topMedications = Array.from(medCounts.entries())
    .map(([name, info]) => ({ name, count: info.count, days: info.days.size }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return {
    totalAttacks: overlapping.length,
    migraineDays,
    confirmedMigraineFreeDays,
    unrecordedDays,
    totalDaysInPeriod,
    manageableCount,
    mildCount,
    moderateCount,
    prostratingCount,
    unratedCount,
    ongoingCount,
    avgPain: painSampleCount > 0 ? painSum / painSampleCount : null,
    painSampleCount,
    avgDurationMinutes: durationSampleCount > 0 ? durationSum / durationSampleCount : null,
    durationSampleCount,
    totalMigraineMinutes: sumMergedIntervalMinutes(clippedIntervals),
    workHoursMissed,
    schoolHoursMissed,
    medicationUsesCount,
    medicationUseDays: medDaySet.size,
    topSymptoms,
    topTriggers,
    topMedications,
    reliefBreakdown,
  };
}

export function calculateMonthStats(
  attacks: MigraineAttack[],
  checkIns: DailyCheckIn[],
  year: number,
  monthIndex0: number,
  nowMs: number = Date.now(),
): PeriodStats {
  const { startDate, endDate } = getMonthRange(year, monthIndex0);
  return calculatePeriodStats(attacks, checkIns, startDate, endDate, nowMs);
}

export function calculateYearStats(
  attacks: MigraineAttack[],
  checkIns: DailyCheckIn[],
  year: number,
  nowMs: number = Date.now(),
): PeriodStats {
  const { startDate, endDate } = getYearRange(year);
  return calculatePeriodStats(attacks, checkIns, startDate, endDate, nowMs);
}

export interface MedicationEffectivenessStat {
  name: string;
  uses: number;
  useDays: number;
  avgTimeUntilReliefMinutes: number | null;
  timeUntilReliefCount: number;
  avgPainDrop: number | null;
  painDropCount: number;
  completeCount: number;
  significantCount: number;
  partialCount: number;
  temporaryCount: number;
  noneCount: number;
  worsenedCount: number;
  notEvaluatedCount: number;
  sideEffects: string[];
}

/**
 * Calculates medication usage and reported relief statistics.
 * NEVER treats missing relief data as successful treatment.
 */
export function calculateMedicationStats(attacks: MigraineAttack[]): MedicationEffectivenessStat[] {
  const map = new Map<
    string,
    {
      uses: number;
      days: Set<string>;
      reliefTimeSum: number;
      reliefTimeCount: number;
      painDropSum: number;
      painDropCount: number;
      completeCount: number;
      significantCount: number;
      partialCount: number;
      temporaryCount: number;
      noneCount: number;
      worsenedCount: number;
      notEvaluatedCount: number;
      sideEffects: Set<string>;
    }
  >();

  for (const attack of attacks) {
    for (const m of attack.medications) {
      const key = m.name.trim();
      if (!key) continue;
      let entry = map.get(key);
      if (!entry) {
        entry = {
          uses: 0,
          days: new Set<string>(),
          reliefTimeSum: 0,
          reliefTimeCount: 0,
          painDropSum: 0,
          painDropCount: 0,
          completeCount: 0,
          significantCount: 0,
          partialCount: 0,
          temporaryCount: 0,
          noneCount: 0,
          worsenedCount: 0,
          notEvaluatedCount: 0,
          sideEffects: new Set<string>(),
        };
        map.set(key, entry);
      }

      entry.uses++;
      entry.days.add(m.dateTaken || attack.startDate);

      if (m.timeUntilReliefMinutes !== null && m.timeUntilReliefMinutes >= 0) {
        entry.reliefTimeSum += m.timeUntilReliefMinutes;
        entry.reliefTimeCount++;
      }

      if (m.painBefore !== null && m.painAfter !== null) {
        entry.painDropSum += m.painBefore - m.painAfter;
        entry.painDropCount++;
      }

      if (m.sideEffects && m.sideEffects.trim()) {
        entry.sideEffects.add(m.sideEffects.trim());
      }

      // Attribute attack's relief outcome carefully; missing/null counts as notEvaluated
      const outcome = attack.reliefOutcome;
      if (outcome === 'complete') entry.completeCount++;
      else if (outcome === 'significant') entry.significantCount++;
      else if (outcome === 'partial') entry.partialCount++;
      else if (outcome === 'temporary') entry.temporaryCount++;
      else if (outcome === 'none') entry.noneCount++;
      else if (outcome === 'worsened') entry.worsenedCount++;
      else entry.notEvaluatedCount++;
    }
  }

  return Array.from(map.entries())
    .map(([name, e]) => ({
      name,
      uses: e.uses,
      useDays: e.days.size,
      avgTimeUntilReliefMinutes: e.reliefTimeCount > 0 ? e.reliefTimeSum / e.reliefTimeCount : null,
      timeUntilReliefCount: e.reliefTimeCount,
      avgPainDrop: e.painDropCount > 0 ? e.painDropSum / e.painDropCount : null,
      painDropCount: e.painDropCount,
      completeCount: e.completeCount,
      significantCount: e.significantCount,
      partialCount: e.partialCount,
      temporaryCount: e.temporaryCount,
      noneCount: e.noneCount,
      worsenedCount: e.worsenedCount,
      notEvaluatedCount: e.notEvaluatedCount,
      sideEffects: Array.from(e.sideEffects),
    }))
    .sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name));
}

export function getTimeOfDayDistribution(attacks: MigraineAttack[]): Array<{ label: string; count: number }> {
  const buckets = [
    { label: '12am–4am', count: 0 },
    { label: '4am–8am', count: 0 },
    { label: '8am–12pm', count: 0 },
    { label: '12pm–4pm', count: 0 },
    { label: '4pm–8pm', count: 0 },
    { label: '8pm–12am', count: 0 },
  ];
  for (const a of attacks) {
    if (!a.startTime) continue;
    const hour = parseInt(a.startTime.split(':')[0], 10);
    if (Number.isNaN(hour) || hour < 0 || hour > 23) continue;
    buckets[Math.floor(hour / 4)].count++;
  }
  return buckets;
}

export function getDayOfWeekDistribution(attacks: MigraineAttack[]): Array<{ label: string; count: number }> {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((label) => ({ label, count: 0 }));
  for (const a of attacks) {
    if (!a.startDate) continue;
    const [y, m, d] = a.startDate.split('-').map((n) => parseInt(n, 10));
    const dow = new Date(y, (m || 1) - 1, d || 1).getDay();
    if (dow >= 0 && dow <= 6) days[dow].count++;
  }
  return days;
}

export function getDaySummary(
  dateStr: string,
  attacks: MigraineAttack[],
  checkIns: DailyCheckIn[],
  nowMs: number = Date.now(),
): {
  attacks: MigraineAttack[];
  highestSeverity: SeverityLevel | null;
  hasProstrating: boolean;
  hasCompletelyProstrating: boolean;
  hasOngoing: boolean;
  confirmedMigraineFree: boolean;
  checkIn: DailyCheckIn | undefined;
} {
  const dayAttacks = attacks.filter((a) => attackOverlapsDate(a, dateStr, nowMs));
  const checkIn = checkIns.find((c) => c.date === dateStr);

  if (dayAttacks.length === 0) {
    return {
      attacks: [],
      highestSeverity: null,
      hasProstrating: false,
      hasCompletelyProstrating: false,
      hasOngoing: false,
      confirmedMigraineFree: Boolean(checkIn?.confirmedMigraineFree),
      checkIn,
    };
  }

  let highestSeverity: SeverityLevel = 'unrated';
  let hasProstrating = false;
  let hasCompletelyProstrating = false;
  let hasOngoing = false;

  for (const a of dayAttacks) {
    const effSev: SeverityLevel =
      a.prostrating.isProstrating === 'yes' || (a.severity as string) === 'severe' || a.severity === 'prostrating'
        ? 'prostrating'
        : normalizeLegacySeverity(a.severity) ?? 'unrated';
    if (severityRank(effSev) > severityRank(highestSeverity)) {
      highestSeverity = effSev;
    }
    if (effSev === 'prostrating') hasProstrating = true;
    if (a.prostrating.isCompletelyProstrating === 'yes') hasCompletelyProstrating = true;
    if (a.isOngoing) hasOngoing = true;
  }

  return {
    attacks: dayAttacks,
    highestSeverity,
    hasProstrating,
    hasCompletelyProstrating,
    hasOngoing,
    confirmedMigraineFree: false,
    checkIn,
  };
}
