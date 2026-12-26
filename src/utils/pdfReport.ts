import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AppSettings, DailyCheckIn, MigraineAttack } from '../types/models';
import {
  APP_NAME,
  MONTH_NAMES,
  MONTH_SHORT_NAMES,
  RELIEF_LABELS,
  REPORT_FOOTER_TEXT,
  WEEKDAY_SHORT_NAMES,
} from '../constants/defaults';
import {
  attackOverlapsRange,
  calculateMedicationStats,
  calculateMonthStats,
  calculatePeriodStats,
  calculateYearStats,
  getDaySummary,
  severityLabel,
  severitySymbol,
} from './calculations';
import {
  formatDate,
  formatDuration,
  formatHoursDecimal,
  formatTime,
  getCalendarGridDates,
  getMonthRange,
  getYearRange,
  safeFilenameDate,
  shiftMonth,
} from './dateTime';

export type ReportType =
  | 'annual_full'
  | 'annual_summary'
  | 'last_3_months'
  | 'last_6_months'
  | 'monthly_full'
  | 'monthly_diary'
  | 'calendar_only'
  | 'individual_attack'
  | 'medication_effectiveness'
  | 'functional_impairment'
  | 'custom_range';

export interface ReportOptions {
  type: ReportType;
  year: number;
  monthIndex0: number;
  customStartDate?: string;
  customEndDate?: string;
  individualAttackId?: string;
  includePatientInfo: boolean;
  includeCharts: boolean;
  includeCalendar: boolean;
  includeRemarks: boolean;
  includeProstrating: boolean;
  includeRecovery: boolean;
  includeFunctional: boolean;
  reportingPeriodLabel?: string;
}

const NAVY: [number, number, number] = [16, 42, 67];
const TEAL: [number, number, number] = [42, 123, 123];
const SLATE: [number, number, number] = [71, 85, 105];
const LIGHT_BG: [number, number, number] = [244, 246, 248];
const BORDER: [number, number, number] = [203, 213, 225];

function severityColors(sev: string): { fill: [number, number, number]; text: [number, number, number] } {
  switch (sev) {
    case 'manageable':
      return { fill: [231, 244, 237], text: [27, 107, 69] };
    case 'moderate':
      return { fill: [253, 244, 227], text: [143, 90, 8] };
    case 'severe':
      return { fill: [252, 234, 234], text: [153, 38, 38] };
    case 'free':
      return { fill: [232, 241, 248], text: [29, 86, 128] };
    default:
      return { fill: [248, 250, 252], text: [100, 116, 139] };
  }
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  const d = doc as unknown as { lastAutoTable?: { finalY?: number } };
  return d.lastAutoTable?.finalY ?? fallback;
}

function addHeadersAndFooters(doc: jsPDF, reportHeaderTitle: string): void {
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();

    // Subtle running header on pages > 1
    if (p > 1) {
      doc.setFontSize(8);
      doc.setTextColor(...SLATE);
      doc.setFont('helvetica', 'normal');
      doc.text(reportHeaderTitle, 36, 22);
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.5);
      doc.line(36, 27, pw - 36, 27);
    }

    // Required footer on every page
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.5);
    doc.line(36, ph - 32, pw - 36, ph - 32);
    doc.setFontSize(7.2);
    doc.setTextColor(...SLATE);
    doc.text(REPORT_FOOTER_TEXT, 36, ph - 20);
    doc.text(`Page ${p} of ${totalPages}`, pw - 36, ph - 20, { align: 'right' });
  }
}

function ensureSpace(doc: jsPDF, currentY: number, needed: number): number {
  const ph = doc.internal.pageSize.getHeight();
  if (currentY + needed > ph - 48) {
    doc.addPage();
    return 44;
  }
  return currentY;
}

function drawVectorBarChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  values: Array<{ label: string; value: number }>,
): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...NAVY);
  doc.text(title, x, y + 10);

  const chartTop = y + 22;
  const chartH = h - 42;
  const chartLeft = x + 28;
  const chartW = w - 34;
  const maxVal = Math.max(1, ...values.map((v) => v.value));

  // Box background
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.5);
  doc.roundedRect(x, chartTop - 6, w, chartH + 26, 4, 4, 'FD');

  // Gridlines
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  for (const frac of [0, 0.5, 1]) {
    const gy = chartTop + chartH - frac * chartH;
    doc.setDrawColor(215, 222, 230);
    doc.line(chartLeft, gy, chartLeft + chartW, gy);
    doc.setTextColor(...SLATE);
    const labelVal = Math.round(maxVal * frac);
    doc.text(String(labelVal), chartLeft - 4, gy + 2.5, { align: 'right' });
  }

  // Bars
  const slotW = chartW / Math.max(1, values.length);
  const barW = Math.min(24, slotW * 0.62);
  values.forEach((item, idx) => {
    const bx = chartLeft + idx * slotW + (slotW - barW) / 2;
    const bh = (item.value / maxVal) * chartH;
    const by = chartTop + chartH - bh;
    if (item.value > 0) {
      doc.setFillColor(...TEAL);
      doc.rect(bx, by, barW, bh, 'F');
      doc.setFontSize(7);
      doc.setTextColor(...NAVY);
      doc.text(String(item.value), bx + barW / 2, by - 3, { align: 'center' });
    }
    doc.setFontSize(7.2);
    doc.setTextColor(...SLATE);
    doc.text(item.label, bx + barW / 2, chartTop + chartH + 11, { align: 'center' });
  });

  return y + h + 8;
}

function drawMonthlyCalendarGrid(
  doc: jsPDF,
  year: number,
  monthIndex0: number,
  attacks: MigraineAttack[],
  checkIns: DailyCheckIn[],
  x: number,
  y: number,
  width: number,
): number {
  const cells = getCalendarGridDates(year, monthIndex0);
  const numRows = Math.ceil(cells.length / 7);
  const cellW = width / 7;
  const headerH = 16;
  const cellH = 33;

  // Weekday headers
  doc.setFillColor(...NAVY);
  doc.rect(x, y, width, headerH, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  WEEKDAY_SHORT_NAMES.forEach((wd, i) => {
    doc.text(wd, x + i * cellW + cellW / 2, y + 11, { align: 'center' });
  });

  let curY = y + headerH;
  for (let r = 0; r < numRows; r++) {
    for (let c = 0; c < 7; c++) {
      const cell = cells[r * 7 + c];
      const cx = x + c * cellW;
      const summary = getDaySummary(cell.date, attacks, checkIns);
      const hasAttacks = summary.attacks.length > 0;

      if (!cell.inMonth) {
        doc.setFillColor(246, 248, 250);
        doc.setDrawColor(226, 232, 240);
        doc.rect(cx, curY, cellW, cellH, 'FD');
        doc.setFontSize(7);
        doc.setTextColor(180, 190, 200);
        doc.text(String(cell.dayNum), cx + 4, curY + 10);
        continue;
      }

      const colorKey = hasAttacks ? summary.highestSeverity || 'unrated' : summary.confirmedMigraineFree ? 'free' : 'none';
      const palette = severityColors(colorKey);
      doc.setFillColor(...palette.fill);
      doc.setDrawColor(175, 188, 202);
      doc.setLineWidth(0.5);
      doc.rect(cx, curY, cellW, cellH, 'FD');

      // Day number
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...(hasAttacks || summary.confirmedMigraineFree ? palette.text : SLATE));
      doc.text(String(cell.dayNum), cx + 4, curY + 10);

      if (hasAttacks) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.6);
        doc.text(`[${severitySymbol(summary.highestSeverity || 'unrated')}]`, cx + cellW - 4, curY + 10, { align: 'right' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.6);
        doc.text(`${summary.attacks.length} atk${summary.attacks.length > 1 ? 's' : ''}`, cx + 4, curY + 20);

        if (summary.hasProstrating) {
          doc.setFillColor(107, 78, 155);
          doc.rect(cx + 3, curY + 22.5, cellW - 6, 8, 'F');
          doc.setTextColor(255, 255, 255);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(5.8);
          doc.text('PRO', cx + cellW / 2, curY + 28.5, { align: 'center' });
        }
      } else if (summary.confirmedMigraineFree) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(...palette.text);
        doc.text('[MF] Free', cx + 4, curY + 22);
      }
    }
    curY += cellH;
  }

  // Grayscale-friendly legend
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...SLATE);
  doc.text(
    'Legend: [M] Manageable  |  [MOD] Moderate  |  [SEV] Severe  |  [PRO] Prostrating (VA Terms)  |  [MF] Confirmed Migraine-Free  |  Blank: No entry',
    x,
    curY + 11,
  );
  return curY + 20;
}

function renderDetailedAttackBlock(
  doc: jsPDF,
  attack: MigraineAttack,
  settings: AppSettings,
  options: ReportOptions,
  startY: number,
): number {
  const pw = doc.internal.pageSize.getWidth();
  const maxW = pw - 72;
  let y = ensureSpace(doc, startY, 105);

  const isProYes = attack.prostrating.isProstrating === 'yes';

  // Header strip
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER);
  doc.rect(36, y, maxW, 20, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...NAVY);
  const titleLeft = `${attack.code}  —  ${formatDate(attack.startDate, settings.dateFormat)} ${formatTime(attack.startTime, settings.timeFormat)}${
    attack.endDate ? ` to ${formatDate(attack.endDate, settings.dateFormat)} ${formatTime(attack.endTime, settings.timeFormat)}` : attack.isOngoing ? ' (Ongoing)' : ''
  }`;
  doc.text(titleLeft, 42, y + 13);

  const sevTag = `[${severitySymbol(attack.severity)}] ${severityLabel(attack.severity)}${isProYes ? '  |  [PRO]' : ''}  |  Pain: ${attack.painPeak ?? '—'}/10  |  ${formatDuration(attack.durationMinutes)}`;
  doc.setFontSize(8);
  doc.setTextColor(...TEAL);
  doc.text(sevTag, pw - 42, y + 13, { align: 'right' });
  y += 26;

  const lines: Array<[string, string]> = [];
  if (attack.location) lines.push(['Location', attack.location]);
  lines.push([
    'Pain Scores',
    `Onset: ${attack.painOnset ?? '—'}/10   Peak: ${attack.painPeak ?? '—'}/10   After treatment: ${attack.painAfterTreatment ?? '—'}/10`,
  ]);
  lines.push(['Symptoms', attack.symptoms.length > 0 ? attack.symptoms.join(', ') : 'None recorded']);
  if (attack.symptomsRemarks) lines.push(['Symptoms Notes', attack.symptomsRemarks]);
  lines.push([
    'Possible Triggers',
    attack.possibleTriggers.length > 0 ? `${attack.possibleTriggers.join(', ')} (suspected/possible)` : 'None recorded',
  ]);
  if (attack.medications.length > 0) {
    lines.push([
      'Medications',
      attack.medications
        .map(
          (m) =>
            `${m.name} (${m.category})${m.dosage ? ` ${m.dosage}${m.unit}` : ''} at ${formatTime(m.timeTaken, settings.timeFormat)}${
              m.timeUntilReliefMinutes !== null ? `, relief in ${formatDuration(m.timeUntilReliefMinutes)}` : ''
            }${m.sideEffects ? `, side effects: ${m.sideEffects}` : ''}`,
        )
        .join('; '),
    ]);
  } else {
    lines.push(['Medications', 'None recorded']);
  }
  lines.push([
    'Relief',
    `${attack.reliefOutcome ? RELIEF_LABELS[attack.reliefOutcome] : 'Not recorded'}${
      attack.reliefMethods.length > 0 ? ` — Methods: ${attack.reliefMethods.join(', ')}` : ''
    }`,
  ]);

  if (options.includeFunctional) {
    const fParts: string[] = [];
    if (attack.functionalImpairment.impacts.length > 0) fParts.push(attack.functionalImpairment.impacts.join(', '));
    if (attack.functionalImpairment.workHoursMissed) fParts.push(`Work missed: ${attack.functionalImpairment.workHoursMissed}h`);
    if (attack.functionalImpairment.schoolHoursMissed) fParts.push(`School missed: ${attack.functionalImpairment.schoolHoursMissed}h`);
    if (attack.functionalImpairment.supervisorNotified) fParts.push('Supervisor notified: Yes');
    if (attack.functionalImpairment.urgentCareOrEdVisit) fParts.push(`Urgent care/ED: Yes (${attack.functionalImpairment.urgentCareNotes || 'no details'})`);
    lines.push(['Functional Impact', fParts.length > 0 ? fParts.join(' | ') : 'None recorded']);
  }

  if (options.includeProstrating && (attack.prostrating.isProstrating || attack.prostrating.requiredStoppingActivities || attack.prostrating.requiredLyingDown || attack.prostrating.ordinaryActivitiesImpossible || attack.prostrating.incapacitationDurationMinutes !== null || attack.prostrating.remarks)) {
    const proStatusLabel =
      attack.prostrating.isProstrating === 'yes'
        ? 'Yes'
        : attack.prostrating.isProstrating === 'no'
        ? 'No'
        : attack.prostrating.isProstrating === 'unsure'
        ? 'Unsure'
        : 'Not specified';
    const pText = `Prostrating (VA Terms): ${proStatusLabel}  |  Stopped Activities: ${attack.prostrating.requiredStoppingActivities ? 'Yes' : 'No'}  |  Required Lying Down: ${
      attack.prostrating.requiredLyingDown ? 'Yes' : 'No'
    }  |  Ordinary Activities Impossible: ${attack.prostrating.ordinaryActivitiesImpossible ? 'Yes' : 'No'}${
      attack.prostrating.incapacitationDurationMinutes !== null
        ? `  |  Incapacitation: ${formatDuration(attack.prostrating.incapacitationDurationMinutes)}`
        : ''
    }`;
    lines.push(['VA Prostrating', pText]);
    if (attack.prostrating.remarks) lines.push(['Prostrating Notes', attack.prostrating.remarks]);
  }

  if (options.includeRecovery && (attack.recovery.symptoms.length > 0 || attack.recovery.recoveryDurationMinutes !== null || attack.recovery.remarks)) {
    const rText = [
      attack.recovery.symptoms.join(', '),
      attack.recovery.recoveryDurationMinutes !== null ? `Duration: ${formatDuration(attack.recovery.recoveryDurationMinutes)}` : '',
      attack.recovery.remarks,
    ]
      .filter(Boolean)
      .join(' | ');
    lines.push(['Recovery', rText]);
  }

  if (options.includeRemarks) {
    lines.push(['Personal Remarks', attack.remarks || 'No personal remarks recorded.']);
  }

  doc.setFontSize(8.2);
  for (const [label, value] of lines) {
    const labelW = 94;
    const textW = maxW - labelW - 10;
    const wrapped = doc.splitTextToSize(value, textW) as string[];
    const blockH = wrapped.length * 10.5 + 3;
    y = ensureSpace(doc, y, blockH + 4);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...NAVY);
    doc.text(`${label}:`, 42, y + 8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    doc.text(wrapped, 42 + labelW, y + 8);
    y += blockH;
  }

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.4);
  doc.line(36, y + 2, pw - 36, y + 2);
  return y + 12;
}

function renderMonthlySection(
  doc: jsPDF,
  year: number,
  monthIndex0: number,
  attacks: MigraineAttack[],
  checkIns: DailyCheckIn[],
  settings: AppSettings,
  options: ReportOptions,
  forceNewPage: boolean,
): void {
  if (forceNewPage) doc.addPage();
  const pw = doc.internal.pageSize.getWidth();
  const maxW = pw - 72;
  let y = 44;

  const stats = calculateMonthStats(attacks, checkIns, year, monthIndex0);
  const { startDate, endDate } = getMonthRange(year, monthIndex0);
  const monthAttacks = attacks
    .filter((a) => attackOverlapsRange(a, startDate, endDate))
    .sort((a, b) => a.startTimestamp - b.startTimestamp);

  // Month Heading
  doc.setFillColor(...NAVY);
  doc.rect(36, y, maxW, 28, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text(`${MONTH_NAMES[monthIndex0]} ${year}`, 46, y + 18);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    monthAttacks.length === 0 ? 'No migraine attacks recorded for this month' : `${stats.totalAttacks} attack(s) • ${stats.migraineDays} migraine day(s)`,
    pw - 46,
    y + 18,
    { align: 'right' },
  );
  y += 38;

  // Monthly Calendar
  if (options.includeCalendar) {
    y = drawMonthlyCalendarGrid(doc, year, monthIndex0, attacks, checkIns, 36, y, maxW);
  }

  // Monthly KPI Summary Table (Manageable, Moderate, Severe + separate VA Prostrating)
  autoTable(doc, {
    startY: y,
    margin: { left: 36, right: 36 },
    theme: 'grid',
    styles: { fontSize: 7.4, cellPadding: 3.6, textColor: [30, 41, 59], halign: 'center' },
    headStyles: { fillColor: LIGHT_BG, textColor: NAVY, fontStyle: 'bold' },
    head: [[
      'Attacks',
      'Migraine Days',
      'Free Days',
      'Manageable',
      'Moderate',
      'Severe',
      'Prostrating',
      'Avg Pain',
      'Avg Dur.',
      'Total Hrs',
      'Work Missed',
    ]],
    body: [[
      String(stats.totalAttacks),
      String(stats.migraineDays),
      String(stats.confirmedMigraineFreeDays),
      String(stats.manageableCount),
      String(stats.moderateCount),
      String(stats.severeCount),
      String(stats.prostratingCount),
      stats.avgPain !== null ? stats.avgPain.toFixed(1) : '—',
      formatDuration(stats.avgDurationMinutes),
      formatHoursDecimal(stats.totalMigraineMinutes),
      `${stats.workHoursMissed.toFixed(1)}h`,
    ]],
  });
  y = getLastTableY(doc, y + 40) + 12;

  if (monthAttacks.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...SLATE);
    doc.text(
      `No migraine attack records were logged during ${MONTH_NAMES[monthIndex0]} ${year}. Confirmed migraine-free days: ${stats.confirmedMigraineFreeDays} of ${stats.totalDaysInPeriod}. Unrecorded days: ${stats.unrecordedDays}.`,
      36,
      y + 10,
      { maxWidth: maxW },
    );
    return;
  }

  // Medication Usage Summary
  if (stats.topMedications.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    doc.text('Medication Usage Summary:', 36, y + 6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(30, 41, 59);
    const medLine = stats.topMedications.map((m) => `${m.name}: ${m.count} use(s) / ${m.days} day(s)`).join('   •   ');
    const wrapped = doc.splitTextToSize(medLine, maxW) as string[];
    doc.text(wrapped, 36, y + 18);
    y += 22 + wrapped.length * 9;
  }

  // Monthly Diary Table (Severity & VA Prostrating separated)
  autoTable(doc, {
    startY: y,
    margin: { left: 36, right: 36, bottom: 44 },
    theme: 'striped',
    styles: { fontSize: 6.6, cellPadding: 2.8, overflow: 'linebreak', textColor: [30, 41, 59] },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
    head: [['Date', 'Start', 'End', 'Dur.', 'Pain', 'Severity', 'Prostrating', 'Symptoms', 'Meds', 'Relief', 'Work']],
    body: monthAttacks.map((a) => {
      const proLabel =
        a.prostrating.isProstrating === 'yes'
          ? 'Yes'
          : a.prostrating.isProstrating === 'no'
          ? 'No'
          : a.prostrating.isProstrating === 'unsure'
          ? 'Unsure'
          : '—';
      return [
        formatDate(a.startDate, settings.dateFormat),
        formatTime(a.startTime, settings.timeFormat),
        a.isOngoing ? 'Live' : a.endTime ? formatTime(a.endTime, settings.timeFormat) : '—',
        a.isOngoing ? 'Live' : formatDuration(a.durationMinutes),
        a.painPeak !== null ? `${a.painPeak}/10` : '—',
        `[${severitySymbol(a.severity)}] ${severityLabel(a.severity)}`,
        proLabel,
        a.symptoms.join(', ') || '—',
        a.medications.map((m) => `${m.name}${m.dosage ? ` ${m.dosage}${m.unit}` : ''}`).join(', ') || '—',
        a.reliefOutcome ? RELIEF_LABELS[a.reliefOutcome] : '—',
        a.functionalImpairment.workHoursMissed ? `${a.functionalImpairment.workHoursMissed}h` : '—',
      ];
    }),
  });
  y = getLastTableY(doc, y + 60) + 16;

  // Detailed Individual Attack Documentation & Complete Remarks
  y = ensureSpace(doc, y, 40);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...NAVY);
  doc.text(`Detailed Attack Documentation — ${MONTH_NAMES[monthIndex0]} ${year}`, 36, y);
  y += 10;

  for (const a of monthAttacks) {
    y = renderDetailedAttackBlock(doc, a, settings, options, y);
  }
}

function renderExaminerQuickSummary(
  doc: jsPDF,
  periodAttacks: MigraineAttack[],
  monthsCovered: number,
  manageableCount: number,
  moderateCount: number,
  severeCount: number,
  prostratingCount: number,
  workHoursMissed: number,
  settings: AppSettings,
  periodTitle: string,
  startY: number,
): number {
  const pw = doc.internal.pageSize.getWidth();
  const maxW = pw - 72;
  let y = ensureSpace(doc, startY, 165);

  const stoppedCount = periodAttacks.filter((a) => a.prostrating.requiredStoppingActivities).length;
  const layDownCount = periodAttacks.filter(
    (a) => a.prostrating.requiredLyingDown || a.functionalImpairment.impacts.includes('Needed to lie down'),
  ).length;
  const workAffectedCount = periodAttacks.filter(
    (a) =>
      (a.functionalImpairment.workHoursMissed ?? 0) > 0 ||
      a.functionalImpairment.impacts.some((i) => i.toLowerCase().includes('work')),
  ).length;

  const avgAttacksPerMo = monthsCovered > 0 ? (periodAttacks.length / monthsCovered).toFixed(1) : '—';
  const avgProsPerMo = monthsCovered > 0 ? (prostratingCount / monthsCovered).toFixed(1) : '—';

  doc.setFillColor(...NAVY);
  doc.rect(36, y, maxW, 20, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`Clinician & Examiner Quick-Review — ${periodTitle}`, 44, y + 13);
  y += 22;

  autoTable(doc, {
    startY: y,
    margin: { left: 36, right: 36 },
    theme: 'grid',
    styles: { fontSize: 7.9, cellPadding: 4, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 165 },
      1: { cellWidth: 105 },
      2: { fontStyle: 'bold', cellWidth: 165 },
      3: { cellWidth: 105 },
    },
    body: [
      ['Total Attacks (Avg / Month)', `${periodAttacks.length} (${avgAttacksPerMo}/mo)`, 'Marked Prostrating (VA Terms) [PRO]', `${prostratingCount} (${avgProsPerMo}/mo)`],
      ['Manageable / Moderate / Severe', `${manageableCount} / ${moderateCount} / ${severeCount}`, 'Attacks Requiring Lying Down', `${layDownCount} of ${periodAttacks.length}`],
      ['Stopped Normal Activities', `${stoppedCount} of ${periodAttacks.length}`, 'Attacks Affecting Work / Hours Missed', `${workAffectedCount} / ${workHoursMissed.toFixed(1)}h`],
    ],
  });
  y = getLastTableY(doc, y + 70) + 12;

  if (periodAttacks.length > 0) {
    y = ensureSpace(doc, y, 70);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...NAVY);
    doc.text('One-Glance Chronological Attack Log (All Recorded Attacks in Period)', 36, y);
    y += 6;

    const sorted = [...periodAttacks].sort((a, b) => a.startTimestamp - b.startTimestamp);
    autoTable(doc, {
      startY: y,
      margin: { left: 36, right: 36, bottom: 44 },
      theme: 'striped',
      styles: { fontSize: 6.7, cellPadding: 2.8, textColor: [30, 41, 59] },
      headStyles: { fillColor: TEAL, textColor: [255, 255, 255], fontStyle: 'bold' },
      head: [['Date', 'Time', 'Dur.', 'Pain', 'Severity', 'Prostrating', 'Lie Down', 'Stopped Act.', 'Work Missed']],
      body: sorted.map((a) => {
        const layDown = a.prostrating.requiredLyingDown || a.functionalImpairment.impacts.includes('Needed to lie down');
        const proLabel =
          a.prostrating.isProstrating === 'yes'
            ? 'Yes'
            : a.prostrating.isProstrating === 'no'
            ? 'No'
            : a.prostrating.isProstrating === 'unsure'
            ? 'Unsure'
            : '—';
        return [
          formatDate(a.startDate, settings.dateFormat),
          `${formatTime(a.startTime, settings.timeFormat)}${a.endTime ? `–${formatTime(a.endTime, settings.timeFormat)}` : a.isOngoing ? ' (Live)' : ''}`,
          a.isOngoing ? 'Live' : formatDuration(a.durationMinutes),
          a.painPeak !== null ? `${a.painPeak}/10` : '—',
          `[${severitySymbol(a.severity)}] ${severityLabel(a.severity)}`,
          proLabel,
          layDown ? 'Yes' : 'No',
          a.prostrating.requiredStoppingActivities ? 'Yes' : 'No',
          a.functionalImpairment.workHoursMissed ? `${a.functionalImpairment.workHoursMissed}h` : '—',
        ];
      }),
    });
    y = getLastTableY(doc, y + 60) + 12;
  }

  return y;
}

export function generatePdfReport(
  attacks: MigraineAttack[],
  checkIns: DailyCheckIn[],
  settings: AppSettings,
  options: ReportOptions,
): { doc: jsPDF; filename: string } {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
  const pw = doc.internal.pageSize.getWidth();
  const maxW = pw - 72;
  const generatedStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  let headerTitle = 'Migraine Diary — Medical Report';
  let filename = `Migraine_Diary_Report_${options.year}.pdf`;

  if (options.type === 'annual_full' || options.type === 'annual_summary') {
    headerTitle = 'Migraine Diary — Annual Medical Summary';
    filename = `Migraine_Diary_Annual_Report_${options.year}.pdf`;
    const yearStats = calculateYearStats(attacks, checkIns, options.year);
    const yearRange = getYearRange(options.year);

    // Cover Page Header Banner
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, pw, 130, 'F');
    doc.setFillColor(...TEAL);
    doc.rect(0, 124, pw, 6, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(190, 215, 225);
    doc.text(APP_NAME.toUpperCase(), 36, 48);

    doc.setFontSize(22);
    doc.setTextColor(255, 255, 255);
    doc.text('Migraine Diary — Annual Medical Summary', 36, 78);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(220, 232, 240);
    doc.text(`Calendar Year ${options.year}  |  Reporting Period: January 1, ${options.year} – December 31, ${options.year}`, 36, 102);

    let y = 158;
    // Metadata strip
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(36, y, maxW, options.includePatientInfo && settings.patientProfile.fullName ? 68 : 42, 4, 4, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text(`Report Generated: ${generatedStr}`, 48, y + 18);
    doc.text(`Reporting Period: ${yearRange.startDate} to ${yearRange.endDate}`, 48, y + 32);
    if (options.includePatientInfo && (settings.patientProfile.fullName || settings.patientProfile.healthcareProvider)) {
      const pLine = [
        settings.patientProfile.fullName ? `Patient: ${settings.patientProfile.fullName}` : '',
        settings.patientProfile.dateOfBirth ? `DOB: ${formatDate(settings.patientProfile.dateOfBirth, settings.dateFormat)}` : '',
        settings.patientProfile.healthcareProvider ? `Provider: ${settings.patientProfile.healthcareProvider}` : '',
      ]
        .filter(Boolean)
        .join('   |   ');
      doc.setFont('helvetica', 'bold');
      doc.text(pLine, 48, y + 52);
      y += 84;
    } else {
      y += 58;
    }

    // Executive Summary Heading
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...NAVY);
    doc.text('Executive Summary', 36, y);
    y += 10;

    autoTable(doc, {
      startY: y,
      margin: { left: 36, right: 36 },
      theme: 'grid',
      styles: { fontSize: 8.6, cellPadding: 5, textColor: [30, 41, 59] },
      headStyles: { fillColor: LIGHT_BG, textColor: NAVY, fontStyle: 'bold' },
      body: [
        ['Total Migraine Attacks', String(yearStats.totalAttacks), 'Total Migraine Days', String(yearStats.migraineDays)],
        ['Confirmed Migraine-Free Days', String(yearStats.confirmedMigraineFreeDays), 'Unrecorded Days', String(yearStats.unrecordedDays)],
        ['Manageable Attacks [M]', String(yearStats.manageableCount), 'Moderate Attacks [MOD]', String(yearStats.moderateCount)],
        ['Severe Attacks [SEV]', String(yearStats.severeCount), 'Prostrating (VA Terms) [PRO]', String(yearStats.prostratingCount)],
        ['Average Pain Intensity', yearStats.avgPain !== null ? `${yearStats.avgPain.toFixed(1)}/10 (n=${yearStats.painSampleCount})` : '—', 'Average Attack Duration', `${formatDuration(yearStats.avgDurationMinutes)} (n=${yearStats.durationSampleCount})`],
        ['Total Migraine Hours', formatHoursDecimal(yearStats.totalMigraineMinutes), 'Work Hours Missed', `${yearStats.workHoursMissed.toFixed(1)} hours`],
        ['School Hours Missed', `${yearStats.schoolHoursMissed.toFixed(1)} hours`, 'Medication Uses / Days', `${yearStats.medicationUsesCount} uses / ${yearStats.medicationUseDays} days`],
      ],
    });
    y = getLastTableY(doc, y + 120) + 18;

    // Top Symptoms / Possible Triggers / Medications
    autoTable(doc, {
      startY: y,
      margin: { left: 36, right: 36 },
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 4.5, overflow: 'linebreak', textColor: [30, 41, 59] },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
      head: [['Most Reported Symptoms', 'Most Reported Possible Triggers*', 'Most Used Medications']],
      body: [[
        yearStats.topSymptoms.slice(0, 6).map((s) => `${s.name} (${s.count})`).join('\n') || 'None recorded',
        yearStats.topTriggers.slice(0, 6).map((t) => `${t.name} (${t.count})`).join('\n') || 'None recorded',
        yearStats.topMedications.slice(0, 6).map((m) => `${m.name} (${m.count} uses)`).join('\n') || 'None recorded',
      ]],
    });
    y = getLastTableY(doc, y + 60) + 8;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE);
    doc.text('*Triggers are suspected/possible associations only. Severity (Manageable, Moderate, Severe) is separate from user-reported Prostrating (VA terms).', 36, y);
    y += 16;

    // Annual Frequency Chart
    if (options.includeCharts) {
      const monthlyBars = MONTH_SHORT_NAMES.map((label, idx) => ({
        label,
        value: calculateMonthStats(attacks, checkIns, options.year, idx).totalAttacks,
      }));
      y = ensureSpace(doc, y, 165);
      drawVectorBarChart(doc, 36, y, maxW, 150, `${options.year} Monthly Migraine Attack Frequency`, monthlyBars);
    }

    // Page 2: Annual Month-by-Month Summary Table
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...NAVY);
    doc.text(`Annual Month-by-Month Summary — ${options.year}`, 36, 48);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE);
    doc.text(
      'Annual averages use individual attack records. Prostrating (VA terms) is tracked separately from severity and not double-counted in total attacks.',
      36,
      62,
    );

    const monthRows = MONTH_NAMES.map((mName, idx) => {
      const ms = calculateMonthStats(attacks, checkIns, options.year, idx);
      if (ms.totalAttacks === 0 && ms.confirmedMigraineFreeDays === 0) {
        return [mName, '0*', '0', '0', '0', '0', '0', '—', '0.0h', '0.0h'];
      }
      return [
        mName,
        String(ms.totalAttacks),
        String(ms.migraineDays),
        String(ms.manageableCount),
        String(ms.moderateCount),
        String(ms.severeCount),
        String(ms.prostratingCount),
        ms.avgPain !== null ? ms.avgPain.toFixed(1) : '—',
        formatHoursDecimal(ms.totalMigraineMinutes),
        `${ms.workHoursMissed.toFixed(1)}h`,
      ];
    });

    monthRows.push([
      'Annual Summary',
      String(yearStats.totalAttacks),
      String(yearStats.migraineDays),
      String(yearStats.manageableCount),
      String(yearStats.moderateCount),
      String(yearStats.severeCount),
      String(yearStats.prostratingCount),
      yearStats.avgPain !== null ? yearStats.avgPain.toFixed(1) : '—',
      formatHoursDecimal(yearStats.totalMigraineMinutes),
      `${yearStats.workHoursMissed.toFixed(1)}h`,
    ]);

    autoTable(doc, {
      startY: 74,
      margin: { left: 36, right: 36 },
      theme: 'grid',
      styles: { fontSize: 7.6, cellPadding: 4, halign: 'center', textColor: [30, 41, 59] },
      columnStyles: { 0: { halign: 'left', fontStyle: 'bold' } },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
      head: [[
        'Month',
        'Attacks',
        'Days',
        'Manageable',
        'Moderate',
        'Severe',
        'Prostrating',
        'Avg Pain',
        'Total Dur.',
        'Work Missed',
      ]],
      body: monthRows,
      didParseCell: (data) => {
        if (data.row.index === 12) {
          data.cell.styles.fillColor = [230, 242, 242];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = NAVY;
        }
      },
    });
    const tableEndY = getLastTableY(doc, 380) + 12;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.6);
    doc.setTextColor(...SLATE);
    doc.text('*Months marked 0* had no recorded attacks or confirmed migraine-free days (unrecorded).', 36, tableEndY);

    const yearAttacks = attacks.filter((a) => attackOverlapsRange(a, yearRange.startDate, yearRange.endDate));
    renderExaminerQuickSummary(
      doc,
      yearAttacks,
      12,
      yearStats.manageableCount,
      yearStats.moderateCount,
      yearStats.severeCount,
      yearStats.prostratingCount,
      yearStats.workHoursMissed,
      settings,
      `Calendar Year ${options.year}`,
      tableEndY + 14,
    );

    // Individual Monthly Sections (all 12 months)
    if (options.type === 'annual_full') {
      for (let m = 0; m < 12; m++) {
        renderMonthlySection(doc, options.year, m, attacks, checkIns, settings, options, true);
      }
    }
  } else if (options.type === 'last_3_months' || options.type === 'last_6_months') {
    const monthCount = options.type === 'last_3_months' ? 3 : 6;
    const monthsList: Array<{ year: number; monthIndex0: number }> = [];
    for (let offset = monthCount - 1; offset >= 0; offset--) {
      monthsList.push(shiftMonth(options.year, options.monthIndex0, -offset));
    }
    const firstRange = getMonthRange(monthsList[0].year, monthsList[0].monthIndex0);
    const lastRange = getMonthRange(monthsList[monthsList.length - 1].year, monthsList[monthsList.length - 1].monthIndex0);
    const periodStats = calculatePeriodStats(attacks, checkIns, firstRange.startDate, lastRange.endDate);
    const periodLabel = `${MONTH_NAMES[monthsList[0].monthIndex0]} ${monthsList[0].year} – ${MONTH_NAMES[monthsList[monthsList.length - 1].monthIndex0]} ${monthsList[monthsList.length - 1].year}`;

    headerTitle = `Migraine Diary — Last ${monthCount} Months Summary`;
    filename = `Migraine_Diary_Last_${monthCount}_Months_${safeFilenameDate()}.pdf`;

    // Cover Banner
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, pw, 126, 'F');
    doc.setFillColor(...TEAL);
    doc.rect(0, 120, pw, 6, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(190, 215, 225);
    doc.text(APP_NAME.toUpperCase(), 36, 46);

    doc.setFontSize(21);
    doc.setTextColor(255, 255, 255);
    doc.text(`Migraine Diary — Last ${monthCount} Months Report`, 36, 76);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(220, 232, 240);
    doc.text(`Reporting Period: ${periodLabel}  (${firstRange.startDate} to ${lastRange.endDate})`, 36, 100);

    let y = 152;
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(36, y, maxW, options.includePatientInfo && settings.patientProfile.fullName ? 62 : 40, 4, 4, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text(`Report Generated: ${generatedStr}`, 48, y + 17);
    doc.text(`Reporting Window: ${monthCount} full calendar months ending ${MONTH_NAMES[options.monthIndex0]} ${options.year}`, 48, y + 31);
    if (options.includePatientInfo && (settings.patientProfile.fullName || settings.patientProfile.healthcareProvider)) {
      const pLine = [
        settings.patientProfile.fullName ? `Patient: ${settings.patientProfile.fullName}` : '',
        settings.patientProfile.dateOfBirth ? `DOB: ${formatDate(settings.patientProfile.dateOfBirth, settings.dateFormat)}` : '',
        settings.patientProfile.healthcareProvider ? `Provider: ${settings.patientProfile.healthcareProvider}` : '',
      ]
        .filter(Boolean)
        .join('   |   ');
      doc.setFont('helvetica', 'bold');
      doc.text(pLine, 48, y + 48);
      y += 78;
    } else {
      y += 56;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...NAVY);
    doc.text(`${monthCount}-Month Executive Summary`, 36, y);
    y += 10;

    autoTable(doc, {
      startY: y,
      margin: { left: 36, right: 36 },
      theme: 'grid',
      styles: { fontSize: 8.6, cellPadding: 5, textColor: [30, 41, 59] },
      body: [
        ['Total Migraine Attacks', String(periodStats.totalAttacks), 'Total Migraine Days', String(periodStats.migraineDays)],
        ['Confirmed Migraine-Free Days', String(periodStats.confirmedMigraineFreeDays), 'Unrecorded Days', String(periodStats.unrecordedDays)],
        ['Manageable Attacks [M]', String(periodStats.manageableCount), 'Moderate Attacks [MOD]', String(periodStats.moderateCount)],
        ['Severe Attacks [SEV]', String(periodStats.severeCount), 'Prostrating (VA Terms) [PRO]', String(periodStats.prostratingCount)],
        ['Average Pain Intensity', periodStats.avgPain !== null ? `${periodStats.avgPain.toFixed(1)}/10 (n=${periodStats.painSampleCount})` : '—', 'Average Attack Duration', `${formatDuration(periodStats.avgDurationMinutes)} (n=${periodStats.durationSampleCount})`],
        ['Total Migraine Hours', formatHoursDecimal(periodStats.totalMigraineMinutes), 'Work Hours Missed', `${periodStats.workHoursMissed.toFixed(1)} hours`],
        ['School Hours Missed', `${periodStats.schoolHoursMissed.toFixed(1)} hours`, 'Medication Uses / Days', `${periodStats.medicationUsesCount} uses / ${periodStats.medicationUseDays} days`],
      ],
    });
    y = getLastTableY(doc, y + 110) + 16;

    // Month-by-month comparison table
    const pRows = monthsList.map((item) => {
      const ms = calculateMonthStats(attacks, checkIns, item.year, item.monthIndex0);
      const label = `${MONTH_NAMES[item.monthIndex0]} ${item.year}`;
      if (ms.totalAttacks === 0 && ms.confirmedMigraineFreeDays === 0) {
        return [label, '0*', '0', '0', '0', '0', '0', '—', '0.0h', '0.0h'];
      }
      return [
        label,
        String(ms.totalAttacks),
        String(ms.migraineDays),
        String(ms.manageableCount),
        String(ms.moderateCount),
        String(ms.severeCount),
        String(ms.prostratingCount),
        ms.avgPain !== null ? ms.avgPain.toFixed(1) : '—',
        formatHoursDecimal(ms.totalMigraineMinutes),
        `${ms.workHoursMissed.toFixed(1)}h`,
      ];
    });
    pRows.push([
      `${monthCount}-Month Summary`,
      String(periodStats.totalAttacks),
      String(periodStats.migraineDays),
      String(periodStats.manageableCount),
      String(periodStats.moderateCount),
      String(periodStats.severeCount),
      String(periodStats.prostratingCount),
      periodStats.avgPain !== null ? periodStats.avgPain.toFixed(1) : '—',
      formatHoursDecimal(periodStats.totalMigraineMinutes),
      `${periodStats.workHoursMissed.toFixed(1)}h`,
    ]);

    autoTable(doc, {
      startY: y,
      margin: { left: 36, right: 36 },
      theme: 'grid',
      styles: { fontSize: 7.4, cellPadding: 3.6, halign: 'center', textColor: [30, 41, 59] },
      columnStyles: { 0: { halign: 'left', fontStyle: 'bold' } },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
      head: [['Month', 'Attacks', 'Days', 'Manageable', 'Moderate', 'Severe', 'Prostrating', 'Avg Pain', 'Total Dur.', 'Work Missed']],
      body: pRows,
      didParseCell: (data) => {
        if (data.row.index === monthCount) {
          data.cell.styles.fillColor = [230, 242, 242];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = NAVY;
        }
      },
    });
    y = getLastTableY(doc, y + 120) + 16;

    if (options.includeCharts) {
      const bars = monthsList.map((item) => ({
        label: `${MONTH_SHORT_NAMES[item.monthIndex0]} ${String(item.year).slice(2)}`,
        value: calculateMonthStats(attacks, checkIns, item.year, item.monthIndex0).totalAttacks,
      }));
      y = ensureSpace(doc, y, 160);
      y = drawVectorBarChart(doc, 36, y, maxW, 145, `Monthly Migraine Attack Frequency (${monthCount} Months)`, bars);
    }

    const windowAttacks = attacks.filter((a) => attackOverlapsRange(a, firstRange.startDate, lastRange.endDate));
    renderExaminerQuickSummary(
      doc,
      windowAttacks,
      monthCount,
      periodStats.manageableCount,
      periodStats.moderateCount,
      periodStats.severeCount,
      periodStats.prostratingCount,
      periodStats.workHoursMissed,
      settings,
      periodLabel,
      y + 8,
    );

    // Individual monthly sections for each month in the window
    for (const item of monthsList) {
      renderMonthlySection(doc, item.year, item.monthIndex0, attacks, checkIns, settings, options, true);
    }
  } else if (options.type === 'monthly_full' || options.type === 'monthly_diary' || options.type === 'calendar_only') {
    const mName = MONTH_NAMES[options.monthIndex0];
    headerTitle = `Migraine Diary — ${mName} ${options.year}`;
    filename = `Migraine_Diary_${mName}_${options.year}.pdf`;
    const monthlyOptions: ReportOptions = {
      ...options,
      includeCalendar: options.type === 'calendar_only' ? true : options.includeCalendar,
    };
    if (options.type === 'calendar_only') {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(...NAVY);
      doc.text(`${APP_NAME} — ${mName} ${options.year} Calendar`, 36, 48);
      drawMonthlyCalendarGrid(doc, options.year, options.monthIndex0, attacks, checkIns, 36, 68, maxW);
    } else {
      renderMonthlySection(doc, options.year, options.monthIndex0, attacks, checkIns, settings, monthlyOptions, false);
    }
  } else if (options.type === 'individual_attack') {
    const target = attacks.find((a) => a.id === options.individualAttackId) || attacks[0];
    headerTitle = `Migraine Diary — Attack Report`;
    filename = `Migraine_Diary_Attack_${target?.code || 'Report'}.pdf`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...NAVY);
    doc.text(`${APP_NAME} — Individual Attack Report`, 36, 48);
    if (target) {
      renderDetailedAttackBlock(doc, target, settings, options, 68);
    } else {
      doc.setFontSize(10);
      doc.text('No attack record selected.', 36, 80);
    }
  } else if (options.type === 'medication_effectiveness') {
    headerTitle = `Migraine Diary — Medication Report (${options.year})`;
    filename = `Migraine_Diary_Medication_Report_${options.year}.pdf`;
    const medStats = calculateMedicationStats(attacks);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...NAVY);
    doc.text(`${APP_NAME} — Medication Effectiveness Report`, 36, 48);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE);
    doc.text('Missing relief data is never treated as successful treatment. This report does not prescribe or recommend medication changes.', 36, 62);
    autoTable(doc, {
      startY: 76,
      margin: { left: 36, right: 36 },
      theme: 'striped',
      styles: { fontSize: 7.6, cellPadding: 4 },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255] },
      head: [['Medication', 'Uses', 'Days', 'Avg Relief Time', 'Complete', 'Sig.', 'Partial', 'Temp.', 'None', 'Worsened', 'Not Eval.']],
      body: medStats.map((s) => [
        s.name,
        String(s.uses),
        String(s.useDays),
        formatDuration(s.avgTimeUntilReliefMinutes),
        String(s.completeCount),
        String(s.significantCount),
        String(s.partialCount),
        String(s.temporaryCount),
        String(s.noneCount),
        String(s.worsenedCount),
        String(s.notEvaluatedCount),
      ]),
    });
  } else if (options.type === 'functional_impairment') {
    headerTitle = `Migraine Diary — Functional Impairment Report`;
    filename = `Migraine_Diary_Functional_Impairment_${options.year}.pdf`;
    const range = getYearRange(options.year);
    const list = attacks
      .filter((a) => attackOverlapsRange(a, range.startDate, range.endDate))
      .sort((a, b) => a.startTimestamp - b.startTimestamp);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...NAVY);
    doc.text(`${APP_NAME} — Functional Impairment Report (${options.year})`, 36, 48);
    autoTable(doc, {
      startY: 66,
      margin: { left: 36, right: 36, bottom: 44 },
      theme: 'striped',
      styles: { fontSize: 7.3, cellPadding: 3.3, overflow: 'linebreak' },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255] },
      head: [['Date', 'Pain', 'Severity', 'Prostrating', 'Work Hrs', 'School Hrs', 'Functional Impacts']],
      body: list.map((a) => {
        const proLabel =
          a.prostrating.isProstrating === 'yes'
            ? 'Yes'
            : a.prostrating.isProstrating === 'no'
            ? 'No'
            : a.prostrating.isProstrating === 'unsure'
            ? 'Unsure'
            : '—';
        return [
          formatDate(a.startDate, settings.dateFormat),
          a.painPeak !== null ? `${a.painPeak}/10` : '—',
          `[${severitySymbol(a.severity)}] ${severityLabel(a.severity)}`,
          proLabel,
          a.functionalImpairment.workHoursMissed ? String(a.functionalImpairment.workHoursMissed) : '—',
          a.functionalImpairment.schoolHoursMissed ? String(a.functionalImpairment.schoolHoursMissed) : '—',
          a.functionalImpairment.impacts.join(', ') || '—',
        ];
      }),
    });
  } else {
    // custom_range
    const startDate = options.customStartDate || `${options.year}-01-01`;
    const endDate = options.customEndDate || `${options.year}-12-31`;
    headerTitle = `Migraine Diary — Custom Report (${startDate} to ${endDate})`;
    filename = `Migraine_Diary_Custom_${startDate}_${endDate}.pdf`;
    const stats = calculatePeriodStats(attacks, checkIns, startDate, endDate);
    const list = attacks
      .filter((a) => attackOverlapsRange(a, startDate, endDate))
      .sort((a, b) => a.startTimestamp - b.startTimestamp);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(...NAVY);
    doc.text(`${APP_NAME} — Custom Date Range Report`, 36, 48);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE);
    doc.text(
      `Period: ${formatDate(startDate, settings.dateFormat)} to ${formatDate(endDate, settings.dateFormat)}  |  Attacks: ${stats.totalAttacks}  |  Manageable: ${stats.manageableCount}  |  Moderate: ${stats.moderateCount}  |  Severe: ${stats.severeCount}  |  Prostrating (VA): ${stats.prostratingCount}`,
      36,
      62,
    );

    let y = 76;
    for (const a of list) {
      y = renderDetailedAttackBlock(doc, a, settings, options, y);
    }
    if (list.length === 0) {
      doc.text('No recorded attacks in this date range.', 36, 90);
    }
  }

  addHeadersAndFooters(doc, headerTitle);
  return { doc, filename };
}
