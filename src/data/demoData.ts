import type { DailyCheckIn, MedicationPreset, MigraineAttack, ReliefOutcome } from '../types/models';
import { createDefaultMedicationPresets } from '../constants/defaults';
import { classifySeverity } from '../utils/calculations';
import { calculateMinutesBetween, pad2, parseLocalDateTime, toLocalDateString } from '../utils/dateTime';

interface SeedAttack {
  month: number; // 1-12
  day: number;
  startTime: string;
  endDayOffset?: number;
  endTime: string;
  painOnset: number;
  painPeak: number;
  painAfter: number | null;
  symptoms: string[];
  triggers: string[];
  meds: Array<{ name: string; dosage: string; unit: string; category: 'rescue' | 'preventive'; timeTaken: string; reliefMin: number | null; sideEffects?: string }>;
  relief: ReliefOutcome;
  reliefMethods: string[];
  impacts: string[];
  workHoursMissed: number | null;
  schoolHoursMissed?: number | null;
  prostrating: 'yes' | 'no' | 'unsure';
  completelyProstrating: 'yes' | 'no' | 'unsure';
  requiredLyingDown: boolean;
  ordinaryImpossible: boolean;
  remarks: string;
  recoverySymptoms?: string[];
  recoveryMinutes?: number | null;
  recoveryRemarks?: string;
}

const FICTIONAL_SEED_2026: SeedAttack[] = [
  {
    month: 1, day: 6, startTime: '08:15', endTime: '13:45', painOnset: 4, painPeak: 7, painAfter: 3,
    symptoms: ['One-sided headache', 'Light sensitivity', 'Neck pain'],
    triggers: ['Lack of sleep', 'Computer screens'],
    meds: [{ name: 'Ubrelvy', dosage: '50', unit: 'mg', category: 'rescue', timeTaken: '08:40', reliefMin: 95 }],
    relief: 'significant', reliefMethods: ['Dark and quiet room', 'Hydration', 'Avoiding screens'],
    impacts: ['Reduced productivity', 'Needed to take a break', 'Unable to use a computer'],
    workHoursMissed: 2.5, prostrating: 'no', completelyProstrating: 'no', requiredLyingDown: true, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Started behind the left eye after a short night of sleep. Took Ubrelvy 50 mg with water and dimmed the office lights. Pain eased enough after about 95 minutes to finish lighter tasks.',
    recoverySymptoms: ['Brain fog'], recoveryMinutes: 120,
  },
  {
    month: 1, day: 18, startTime: '19:30', endDayOffset: 1, endTime: '06:15', painOnset: 6, painPeak: 9, painAfter: 5,
    symptoms: ['Throbbing headache', 'Nausea', 'Vomiting', 'Light sensitivity', 'Sound sensitivity'],
    triggers: ['Weather changes', 'Stress'],
    meds: [{ name: 'Nurtec ODT', dosage: '75', unit: 'mg', category: 'rescue', timeTaken: '19:50', reliefMin: 150, sideEffects: 'Mild drowsiness' }],
    relief: 'partial', reliefMethods: ['Lying down', 'Dark and quiet room', 'Cold compress', 'Sleep'],
    impacts: ['Had to stop working', 'Needed to lie down', 'Needed a dark and quiet room', 'Canceled personal activities'],
    workHoursMissed: 0, prostrating: 'yes', completelyProstrating: 'no', requiredLyingDown: true, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Strong barometric drop arrived in the evening. Attack crossed midnight and lasted until early morning. Severe throbbing pain with nausea forced me to stay in a dark, quiet bedroom with a cold pack until I slept.',
    recoverySymptoms: ['Next-day fatigue', 'Lingering headache', 'Continued light sensitivity'], recoveryMinutes: 480,
    recoveryRemarks: 'FICTIONAL SAMPLE: Felt drained the following morning and avoided bright screens.',
  },
  {
    month: 2, day: 3, startTime: '10:00', endTime: '12:30', painOnset: 3, painPeak: 4, painAfter: 1,
    symptoms: ['Head pressure', 'Neck pain'],
    triggers: ['Dehydration', 'Skipped meals'],
    meds: [{ name: 'Ibuprofen', dosage: '400', unit: 'mg', category: 'rescue', timeTaken: '10:15', reliefMin: 45 }],
    relief: 'complete', reliefMethods: ['Hydration', 'Rest'],
    impacts: ['Continued activities with difficulty'],
    workHoursMissed: 0, prostrating: 'no', completelyProstrating: 'no', requiredLyingDown: false, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Mild bilateral pressure after skipping breakfast. Hydrated, ate lunch early, and took ibuprofen with complete relief.',
  },
  {
    month: 2, day: 14, startTime: '14:15', endTime: '22:00', painOnset: 5, painPeak: 8, painAfter: 4,
    symptoms: ['Pulsating headache', 'One-sided headache', 'Visual aura', 'Flashing lights', 'Light sensitivity', 'Nausea'],
    triggers: ['LED lighting', 'Strong fragrances'],
    meds: [{ name: 'Ubrelvy', dosage: '50', unit: 'mg', category: 'rescue', timeTaken: '14:30', reliefMin: 120 }],
    relief: 'partial', reliefMethods: ['Dark and quiet room', 'Eye mask', 'Lying down'],
    impacts: ['Sent home from work', 'Unable to drive safely', 'Needed to lie down', 'Unable to perform military duties'],
    workHoursMissed: 4, prostrating: 'yes', completelyProstrating: 'yes', requiredLyingDown: true, ordinaryImpossible: true,
    remarks: 'FICTIONAL SAMPLE: Visual aura with zigzag flashing lights began in a brightly lit conference room under flickering LED fixtures and strong cologne. Had to stop all tasks immediately, arrange a ride home, and lie completely still in a dark room for several hours.',
    recoverySymptoms: ['Next-day fatigue', 'Brain fog', 'Difficulty concentrating'], recoveryMinutes: 360,
  },
  {
    month: 2, day: 14, startTime: '23:10', endDayOffset: 1, endTime: '02:40', painOnset: 4, painPeak: 6, painAfter: 3,
    symptoms: ['Throbbing headache', 'Sound sensitivity'],
    triggers: ['Interrupted sleep'],
    meds: [{ name: 'Acetaminophen', dosage: '500', unit: 'mg', category: 'rescue', timeTaken: '23:20', reliefMin: 75 }],
    relief: 'temporary', reliefMethods: ['Sleep', 'Avoiding noise'],
    impacts: ['Needed to lie down'],
    workHoursMissed: 0, prostrating: 'no', completelyProstrating: 'no', requiredLyingDown: true, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Second distinct attack starting late the same date after pain briefly subsided earlier in the evening. Demonstrates multiple attacks logged on one calendar date.',
  },
  {
    month: 3, day: 11, startTime: '07:00', endTime: '11:30', painOnset: 4, painPeak: 5, painAfter: 2,
    symptoms: ['Pain behind the eyes', 'Fatigue', 'Brain fog'],
    triggers: ['Caffeine withdrawal', 'Lack of sleep'],
    meds: [{ name: 'Acetaminophen', dosage: '500', unit: 'mg', category: 'rescue', timeTaken: '07:30', reliefMin: 60 }],
    relief: 'significant', reliefMethods: ['Hydration', 'Rest'],
    impacts: ['Continued activities with difficulty', 'Reduced productivity'],
    workHoursMissed: 1, prostrating: 'no', completelyProstrating: 'no', requiredLyingDown: false, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Woke up with dull ache behind both eyes. Delayed morning coffee and slept 5 hours.',
  },
  {
    month: 3, day: 25, startTime: '13:00', endTime: '20:30', painOnset: 6, painPeak: 8, painAfter: 6,
    symptoms: ['Throbbing headache', 'Dizziness', 'Light sensitivity', 'Sound sensitivity', 'Nausea'],
    triggers: ['Stress', 'Crowded environments', 'Loud noises'],
    meds: [{ name: 'Zavzpret', dosage: '10', unit: 'mg', category: 'rescue', timeTaken: '13:20', reliefMin: 40, sideEffects: 'Unpleasant taste briefly' }],
    relief: 'temporary', reliefMethods: ['Dark and quiet room', 'Cold compress', 'Avoiding noise'],
    impacts: ['Missed work entirely', 'Had to stop working', 'Needed assistance from another person', 'Needed to lie down'],
    workHoursMissed: 6, prostrating: 'yes', completelyProstrating: 'yes', requiredLyingDown: true, ordinaryImpossible: true,
    remarks: 'FICTIONAL SAMPLE: Severe attack with dizziness and nausea. Nasal spray took the edge off briefly after 40 minutes, but pain returned by late afternoon. Unable to perform ordinary household or work activities.',
    recoverySymptoms: ['Next-day fatigue', 'Reduced productivity'], recoveryMinutes: 420,
  },
  {
    month: 4, day: 9, startTime: '16:40', endTime: '21:10', painOnset: 5, painPeak: 7, painAfter: 2,
    symptoms: ['One-sided headache', 'Pain behind the eyes', 'Light sensitivity'],
    triggers: ['Bright sunlight', 'Computer screens'],
    meds: [{ name: 'Ubrelvy', dosage: '50', unit: 'mg', category: 'rescue', timeTaken: '17:00', reliefMin: 80 }],
    relief: 'significant', reliefMethods: ['Eye mask', 'Dark and quiet room', 'Avoiding screens'],
    impacts: ['Needed to take a break', 'Unable to use a computer'],
    workHoursMissed: 1.5, prostrating: 'no', completelyProstrating: 'no', requiredLyingDown: true, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Triggered possibly by driving into bright afternoon glare followed by spreadsheet work.',
  },
  {
    month: 4, day: 22, startTime: '06:30', endTime: '14:00', painOnset: 7, painPeak: 9, painAfter: 8,
    symptoms: ['Pulsating headache', 'Nausea', 'Vomiting', 'Vertigo', 'Light sensitivity', 'Sound sensitivity', 'Smell sensitivity'],
    triggers: ['Weather changes', 'Interrupted sleep'],
    meds: [
      { name: 'Ubrelvy', dosage: '50', unit: 'mg', category: 'rescue', timeTaken: '06:45', reliefMin: null },
      { name: 'Ibuprofen', dosage: '400', unit: 'mg', category: 'rescue', timeTaken: '09:30', reliefMin: null },
    ],
    relief: 'none', reliefMethods: ['Dark and quiet room', 'Lying down', 'Cold compress', 'Sleep'],
    impacts: ['Missed work entirely', 'Unable to drive safely', 'Unable to perform household activities', 'Needed assistance from another person', 'Needed a dark and quiet room'],
    workHoursMissed: 8, prostrating: 'yes', completelyProstrating: 'yes', requiredLyingDown: true, ordinaryImpossible: true,
    remarks: 'FICTIONAL SAMPLE: Woke up with severe vertigo and throbbing right-sided pain. First rescue medication gave no measurable relief. Supervisor was notified that I could not report for duty. Remained incapacitated in bed until mid-afternoon.',
    recoverySymptoms: ['Next-day fatigue', 'Brain fog', 'Lingering headache', 'Reduced productivity'], recoveryMinutes: 600,
    recoveryRemarks: 'FICTIONAL SAMPLE: Needed a calm recovery evening and light schedule the following morning.',
  },
  {
    month: 5, day: 15, startTime: '11:20', endTime: '15:00', painOnset: 3, painPeak: 5, painAfter: 2,
    symptoms: ['Head pressure', 'Neck pain', 'Difficulty concentrating'],
    triggers: ['Sinus symptoms', 'Weather changes'],
    meds: [{ name: 'Acetaminophen', dosage: '500', unit: 'mg', category: 'rescue', timeTaken: '11:40', reliefMin: 70 }],
    relief: 'partial', reliefMethods: ['Rest', 'Hydration'],
    impacts: ['Continued activities with difficulty', 'Reduced productivity'],
    workHoursMissed: 0, prostrating: 'no', completelyProstrating: 'no', requiredLyingDown: false, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Spring pollen and pressure swing preceded bilateral dull pressure.',
  },
  {
    month: 6, day: 4, startTime: '15:00', endTime: '19:45', painOnset: 5, painPeak: 6, painAfter: 2,
    symptoms: ['One-sided headache', 'Fatigue', 'Light sensitivity'],
    triggers: ['Dehydration', 'Physical exertion'],
    meds: [{ name: 'Nurtec ODT', dosage: '75', unit: 'mg', category: 'rescue', timeTaken: '15:20', reliefMin: 65 }],
    relief: 'significant', reliefMethods: ['Hydration', 'Cold compress', 'Rest'],
    impacts: ['Needed to take a break', 'Canceled personal activities'],
    workHoursMissed: 2, prostrating: 'no', completelyProstrating: 'no', requiredLyingDown: true, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Occurred after outdoor exertion in warm weather.',
  },
  {
    month: 6, day: 21, startTime: '09:00', endTime: '18:30', painOnset: 6, painPeak: 9, painAfter: 4,
    symptoms: ['Throbbing headache', 'Nausea', 'Light sensitivity', 'Sound sensitivity', 'Blurred vision', 'Blind spots'],
    triggers: ['Bright sunlight', 'Lack of sleep', 'Stress'],
    meds: [{ name: 'Nurtec ODT', dosage: '75', unit: 'mg', category: 'rescue', timeTaken: '09:15', reliefMin: 180 }],
    relief: 'partial', reliefMethods: ['Dark and quiet room', 'Eye mask', 'Lying down', 'Cold compress'],
    impacts: ['Had to stop working', 'Missed work entirely', 'Unable to drive safely', 'Needed to lie down'],
    workHoursMissed: 8, prostrating: 'yes', completelyProstrating: 'yes', requiredLyingDown: true, ordinaryImpossible: true,
    remarks: 'FICTIONAL SAMPLE: Blind spot developed in upper-right field of vision before intense throbbing set in. Long prostrating episode requiring complete bed rest all day.',
    recoverySymptoms: ['Next-day fatigue', 'Brain fog'], recoveryMinutes: 480,
  },
  {
    month: 7, day: 8, startTime: '14:00', endTime: '17:30', painOnset: 4, painPeak: 5, painAfter: 1,
    symptoms: ['Pain behind the eyes', 'Light sensitivity'],
    triggers: ['Computer screens', 'LED lighting'],
    meds: [{ name: 'Ibuprofen', dosage: '400', unit: 'mg', category: 'rescue', timeTaken: '14:15', reliefMin: 55 }],
    relief: 'complete', reliefMethods: ['Avoiding screens', 'Rest'],
    impacts: ['Continued activities with difficulty'],
    workHoursMissed: 0.5, prostrating: 'no', completelyProstrating: 'no', requiredLyingDown: false, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Manageable screen-related attack that responded well to early ibuprofen and a short screen break.',
  },
  {
    month: 8, day: 12, startTime: '18:00', endDayOffset: 1, endTime: '01:30', painOnset: 5, painPeak: 7, painAfter: 3,
    symptoms: ['Pulsating headache', 'Nausea', 'Sound sensitivity'],
    triggers: ['Weather changes', 'Certain foods'],
    meds: [{ name: 'Ubrelvy', dosage: '50', unit: 'mg', category: 'rescue', timeTaken: '18:30', reliefMin: 110 }],
    relief: 'significant', reliefMethods: ['Dark and quiet room', 'Lying down', 'Avoiding noise'],
    impacts: ['Canceled personal activities', 'Needed to lie down'],
    workHoursMissed: 0, prostrating: 'yes', completelyProstrating: 'no', requiredLyingDown: true, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Evening storm rolled in. Had to cancel dinner plans and rest quietly until after midnight.',
  },
  {
    month: 9, day: 19, startTime: '07:45', endTime: '13:15', painOnset: 4, painPeak: 6, painAfter: 2,
    symptoms: ['One-sided headache', 'Neck pain', 'Brain fog'],
    triggers: ['Stress', 'Interrupted sleep'],
    meds: [{ name: 'Nurtec ODT', dosage: '75', unit: 'mg', category: 'rescue', timeTaken: '08:00', reliefMin: 75 }],
    relief: 'significant', reliefMethods: ['Rest', 'Cold compress', 'Hydration'],
    impacts: ['Reduced productivity', 'Needed to take a break', 'Unable to concentrate'],
    workHoursMissed: 3, prostrating: 'no', completelyProstrating: 'no', requiredLyingDown: true, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Woke up with stiff neck and progressing left-sided headache.',
  },
  {
    month: 10, day: 11, startTime: '12:30', endTime: '20:00', painOnset: 6, painPeak: 8, painAfter: 4,
    symptoms: ['Throbbing headache', 'Nausea', 'Light sensitivity', 'Sound sensitivity', 'Weakness'],
    triggers: ['Strong fragrances', 'Loud noises', 'Crowded environments'],
    meds: [{ name: 'Zavzpret', dosage: '10', unit: 'mg', category: 'rescue', timeTaken: '12:50', reliefMin: 50 }],
    relief: 'partial', reliefMethods: ['Dark and quiet room', 'Lying down', 'Avoiding noise'],
    impacts: ['Had to stop working', 'Sent home from work', 'Needed to lie down', 'Needed a dark and quiet room'],
    workHoursMissed: 4.5, prostrating: 'yes', completelyProstrating: 'yes', requiredLyingDown: true, ordinaryImpossible: true,
    remarks: 'FICTIONAL SAMPLE: Exposure to loud event space and perfume triggered escalating severe pain and weakness. Could not continue ordinary activities for the remainder of the afternoon.',
    recoverySymptoms: ['Next-day fatigue', 'Lingering headache'], recoveryMinutes: 300,
  },
  {
    month: 11, day: 5, startTime: '09:30', endTime: '14:00', painOnset: 3, painPeak: 4, painAfter: 1,
    symptoms: ['Head pressure', 'Fatigue'],
    triggers: ['Dehydration', 'Skipped meals'],
    meds: [{ name: 'Acetaminophen', dosage: '500', unit: 'mg', category: 'rescue', timeTaken: '09:45', reliefMin: 50 }],
    relief: 'complete', reliefMethods: ['Hydration', 'Rest'],
    impacts: ['Continued normal activities'],
    workHoursMissed: 0, prostrating: 'no', completelyProstrating: 'no', requiredLyingDown: false, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Mild headache resolved quickly after drinking electrolytes and resting briefly.',
  },
  {
    month: 12, day: 10, startTime: '08:00', endTime: '15:30', painOnset: 5, painPeak: 8, painAfter: 3,
    symptoms: ['One-sided headache', 'Throbbing headache', 'Light sensitivity', 'Nausea', 'Neck pain'],
    triggers: ['Stress', 'Lack of sleep', 'Weather changes'],
    meds: [{ name: 'Ubrelvy', dosage: '50', unit: 'mg', category: 'rescue', timeTaken: '08:20', reliefMin: 110 }],
    relief: 'significant', reliefMethods: ['Dark and quiet room', 'Eye mask', 'Cold compress', 'Lying down'],
    impacts: ['Missed work entirely', 'Unable to concentrate', 'Needed to lie down'],
    workHoursMissed: 7, prostrating: 'yes', completelyProstrating: 'no', requiredLyingDown: true, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Cold front arrived overnight. Needed to stay off screens and lie down with a cold compress before pain dropped to a manageable 3.',
    recoverySymptoms: ['Next-day fatigue', 'Brain fog'], recoveryMinutes: 240,
  },
  {
    month: 12, day: 19, startTime: '16:15', endTime: '20:45', painOnset: 4, painPeak: 6, painAfter: 2,
    symptoms: ['Pain behind the eyes', 'Blurred vision', 'Sound sensitivity'],
    triggers: ['Computer screens', 'Anxiety'],
    meds: [{ name: 'Nurtec ODT', dosage: '75', unit: 'mg', category: 'rescue', timeTaken: '16:30', reliefMin: 70 }],
    relief: 'significant', reliefMethods: ['Avoiding screens', 'Avoiding noise', 'Rest'],
    impacts: ['Reduced productivity', 'Canceled personal activities'],
    workHoursMissed: 1, prostrating: 'no', completelyProstrating: 'no', requiredLyingDown: false, ordinaryImpossible: false,
    remarks: 'FICTIONAL SAMPLE: Late afternoon moderate attack. Recovered in time for a quiet evening.',
  },
];

export function buildDemoDataset(year: number = 2026): {
  attacks: MigraineAttack[];
  medications: MedicationPreset[];
  checkIns: DailyCheckIn[];
} {
  const nowIso = new Date().toISOString();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const medications = createDefaultMedicationPresets();

  const attacks: MigraineAttack[] = FICTIONAL_SEED_2026.map((seed, idx) => {
    const startDate = `${year}-${pad2(seed.month)}-${pad2(seed.day)}`;
    const startDateObj = new Date(year, seed.month - 1, seed.day);
    const endDateObj = new Date(startDateObj.getTime());
    if (seed.endDayOffset) endDateObj.setDate(endDateObj.getDate() + seed.endDayOffset);
    const endDate = toLocalDateString(endDateObj);
    const startTimestamp = parseLocalDateTime(startDate, seed.startTime);
    const endTimestamp = parseLocalDateTime(endDate, seed.endTime);
    const durationMinutes = calculateMinutesBetween(startTimestamp, endTimestamp);

    return {
      id: `demo-atk-${year}-${String(idx + 1).padStart(3, '0')}`,
      code: `DEMO-${year}-${String(idx + 1).padStart(4, '0')}`,
      startDate,
      startTime: seed.startTime,
      endDate,
      endTime: seed.endTime,
      startTimestamp,
      endTimestamp,
      durationMinutes,
      durationIsManual: false,
      isOngoing: false,
      isEstimated: false,
      timeZone: tz,
      location: 'Home / Work (Fictional)',
      painOnset: seed.painOnset,
      painPeak: seed.painPeak,
      painAfterTreatment: seed.painAfter,
      severityOverride: null,
      severity: classifySeverity(seed.painPeak),
      symptoms: seed.symptoms,
      symptomsRemarks: '',
      possibleTriggers: seed.triggers,
      medications: seed.meds.map((m, mIdx) => ({
        id: `demo-med-${idx}-${mIdx}`,
        name: m.name,
        category: m.category,
        dosage: m.dosage,
        unit: m.unit,
        dateTaken: startDate,
        timeTaken: m.timeTaken,
        painBefore: seed.painPeak,
        painAfter: seed.painAfter,
        timeUntilReliefMinutes: m.reliefMin,
        durationOfReliefMinutes: m.reliefMin ? 360 : null,
        sideEffects: m.sideEffects || '',
        remarks: '',
      })),
      reliefOutcome: seed.relief,
      reliefMethods: seed.reliefMethods,
      reliefRemarks: '',
      functionalImpairment: {
        impacts: seed.impacts,
        workHoursMissed: seed.workHoursMissed,
        schoolHoursMissed: seed.schoolHoursMissed ?? null,
        activitiesCanceled: seed.impacts.includes('Canceled personal activities') ? 'Evening plans' : '',
        assistanceReceived: seed.impacts.includes('Needed assistance from another person') ? 'Spouse / family member assisted with household tasks' : '',
        supervisorNotified: (seed.workHoursMissed ?? 0) >= 4,
        medicalAppointmentsMissed: '',
        urgentCareOrEdVisit: false,
        urgentCareNotes: '',
        remarks: '',
      },
      prostrating: {
        isProstrating: seed.prostrating,
        isCompletelyProstrating: seed.completelyProstrating,
        requiredStoppingActivities: seed.prostrating === 'yes',
        requiredLyingDown: seed.requiredLyingDown,
        ordinaryActivitiesImpossible: seed.ordinaryImpossible,
        incapacitationDurationMinutes: seed.prostrating === 'yes' && durationMinutes ? Math.round(durationMinutes * 0.7) : null,
        remarks: '',
      },
      remarks: seed.remarks,
      recovery: {
        symptoms: seed.recoverySymptoms || [],
        recoveryDurationMinutes: seed.recoveryMinutes ?? null,
        resumedNormalDate: '',
        resumedNormalTime: '',
        remarks: seed.recoveryRemarks || '',
      },
      isIncomplete: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  // Confirmed migraine-free check-ins (explicitly distinct from unrecorded days!)
  const checkIns: DailyCheckIn[] = [];
  const attackDateSet = new Set(attacks.map((a) => a.startDate));
  for (let month = 1; month <= 12; month++) {
    for (const day of [2, 5, 10, 16, 20, 27]) {
      const dateStr = `${year}-${pad2(month)}-${pad2(day)}`;
      if (attackDateSet.has(dateStr)) continue;
      checkIns.push({
        date: dateStr,
        sleepHours: 7.5,
        sleepQuality: 'good',
        stressLevel: 'low',
        hydrationLevel: 'adequate',
        caffeineIntake: '1 cup coffee',
        preventiveMedTaken: true,
        migraineOccurred: false,
        confirmedMigraineFree: true,
        remarks: 'FICTIONAL SAMPLE: Confirmed migraine-free day.',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  return { attacks, medications, checkIns };
}
