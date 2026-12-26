import type { MigraineAttack, DateFormat, TimeFormat } from '../types/models';
import { RELIEF_LABELS } from '../constants/defaults';
import { formatDate, formatDuration, formatTime } from './dateTime';
import { severityLabel } from './calculations';

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildAttacksCsv(
  attacks: MigraineAttack[],
  dateFormat: DateFormat = 'MM/DD/YYYY',
  timeFormat: TimeFormat = '12h',
): string {
  const headers = [
    'Attack ID',
    'Start Date',
    'Start Time',
    'End Date',
    'End Time',
    'Duration',
    'Duration (Minutes)',
    'Ongoing',
    'Estimated',
    'Pain Onset',
    'Peak Pain',
    'Pain After Treatment',
    'Severity',
    'Prostrating (VA Terms)',
    'Symptoms',
    'Possible Triggers',
    'Medications Taken',
    'Relief Outcome',
    'Relief Methods',
    'Functional Impairment',
    'Work Hours Missed',
    'School Hours Missed',
    'Recovery Symptoms',
    'Personal Remarks',
  ];

  const sorted = [...attacks].sort((a, b) => a.startTimestamp - b.startTimestamp);
  const rows = sorted.map((a) => [
    a.code,
    formatDate(a.startDate, dateFormat),
    formatTime(a.startTime, timeFormat),
    a.endDate ? formatDate(a.endDate, dateFormat) : '',
    a.endTime ? formatTime(a.endTime, timeFormat) : '',
    formatDuration(a.durationMinutes),
    a.durationMinutes ?? '',
    a.isOngoing ? 'Yes' : 'No',
    a.isEstimated ? 'Yes' : 'No',
    a.painOnset ?? '',
    a.painPeak ?? '',
    a.painAfterTreatment ?? '',
    severityLabel(a.severity),
    a.prostrating.isProstrating === 'yes' ? 'Yes' : a.prostrating.isProstrating === 'no' ? 'No' : a.prostrating.isProstrating === 'unsure' ? 'Unsure' : '',
    a.symptoms.join('; '),
    a.possibleTriggers.join('; '),
    a.medications
      .map((m) => `${m.name}${m.dosage ? ` ${m.dosage}${m.unit}` : ''}${m.timeTaken ? ` @ ${formatTime(m.timeTaken, timeFormat)}` : ''}`)
      .join('; '),
    a.reliefOutcome ? RELIEF_LABELS[a.reliefOutcome] : '',
    a.reliefMethods.join('; '),
    a.functionalImpairment.impacts.join('; '),
    a.functionalImpairment.workHoursMissed ?? '',
    a.functionalImpairment.schoolHoursMissed ?? '',
    a.recovery.symptoms.join('; '),
    a.remarks,
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

interface AndroidExportBridge {
  saveFile?: (base64Data: string, filename: string, mimeType: string) => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function triggerBrowserDownload(content: Blob | string, filename: string, mimeType: string): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const bridge = (window as unknown as { AndroidExportBridge?: AndroidExportBridge }).AndroidExportBridge;
  if (bridge && typeof bridge.saveFile === 'function') {
    void blobToBase64(blob).then((b64) => {
      bridge.saveFile!(b64, filename, mimeType || blob.type || 'application/octet-stream');
    });
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 150);
}

export async function canShareFiles(): Promise<boolean> {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
}

export async function shareFileIfSupported(blob: Blob, filename: string, title: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title, files: [file] });
        return true;
      }
    }
  } catch {
    // user cancelled or unsupported
  }
  return false;
}
