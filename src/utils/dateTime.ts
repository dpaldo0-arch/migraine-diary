import type { DateFormat, TimeFormat } from '../types/models';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalDateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function toLocalTimeString(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function todayDateString(): string {
  return toLocalDateString(new Date());
}

export function nowTimeString(): string {
  return toLocalTimeString(new Date());
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function parseLocalDateTime(dateStr: string, timeStr: string): number {
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  const [hh, mm] = (timeStr || '00:00').split(':').map((n) => parseInt(n, 10));
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
}

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getMonthRange(year: number, monthIndex0: number): {
  startDate: string;
  endDate: string;
  startMs: number;
  endMs: number;
  daysInMonth: number;
} {
  const daysInMonth = getDaysInMonth(year, monthIndex0);
  const startDate = `${year}-${pad2(monthIndex0 + 1)}-01`;
  const endDate = `${year}-${pad2(monthIndex0 + 1)}-${pad2(daysInMonth)}`;
  const startMs = new Date(year, monthIndex0, 1, 0, 0, 0, 0).getTime();
  const endMs = new Date(year, monthIndex0 + 1, 1, 0, 0, 0, 0).getTime();
  return { startDate, endDate, startMs, endMs, daysInMonth };
}

export function getYearRange(year: number): {
  startDate: string;
  endDate: string;
  startMs: number;
  endMs: number;
  daysInYear: number;
} {
  const startDate = `${year}-01-01`;
  const endDate = `${year}-12-31`;
  const startMs = new Date(year, 0, 1, 0, 0, 0, 0).getTime();
  const endMs = new Date(year + 1, 0, 1, 0, 0, 0, 0).getTime();
  return { startDate, endDate, startMs, endMs, daysInYear: isLeapYear(year) ? 366 : 365 };
}

export function getDateRangeMs(startDate: string, endDate: string): {
  startMs: number;
  endMs: number;
  totalDays: number;
} {
  const s = parseLocalDate(startDate);
  const e = parseLocalDate(endDate);
  const endExclusive = new Date(e.getFullYear(), e.getMonth(), e.getDate() + 1, 0, 0, 0, 0);
  const totalDays = enumerateDates(startDate, endDate).length;
  return { startMs: s.getTime(), endMs: endExclusive.getTime(), totalDays };
}

export function enumerateDates(startDate: string, endDate: string): string[] {
  if (!startDate || !endDate || startDate > endDate) return [];
  const result: string[] = [];
  const cur = parseLocalDate(startDate);
  const end = parseLocalDate(endDate);
  let guard = 0;
  while (cur <= end && guard < 4000) {
    result.push(toLocalDateString(cur));
    cur.setDate(cur.getDate() + 1);
    guard++;
  }
  return result;
}

export function formatDate(dateStr: string, format: DateFormat = 'MM/DD/YYYY'): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [y, m, d] = parts;
  switch (format) {
    case 'DD/MM/YYYY':
      return `${d}/${m}/${y}`;
    case 'YYYY-MM-DD':
      return `${y}-${m}-${d}`;
    case 'MM/DD/YYYY':
    default:
      return `${m}/${d}/${y}`;
  }
}

export function formatTime(timeStr: string, format: TimeFormat = '12h'): string {
  if (!timeStr) return '—';
  const [hStr, mStr] = timeStr.split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  if (format === '24h') {
    return `${pad2(h)}:${pad2(m)}`;
  }
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad2(m)} ${period}`;
}

export function formatDuration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes) || minutes < 0) {
    return '—';
  }
  const rounded = Math.round(minutes);
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function formatElapsedMs(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}`;
}

export function formatHoursDecimal(minutes: number): string {
  const hrs = minutes / 60;
  return `${hrs.toFixed(1)}h`;
}

export function calculateMinutesBetween(startTimestamp: number, endTimestamp: number | null): number | null {
  if (endTimestamp === null || Number.isNaN(startTimestamp) || Number.isNaN(endTimestamp)) {
    return null;
  }
  const diff = Math.round((endTimestamp - startTimestamp) / 60000);
  return diff >= 0 ? diff : null;
}

export function shiftMonth(year: number, monthIndex0: number, delta: number): { year: number; monthIndex0: number } {
  const d = new Date(year, monthIndex0 + delta, 1);
  return { year: d.getFullYear(), monthIndex0: d.getMonth() };
}

export function getCalendarGridDates(year: number, monthIndex0: number): Array<{ date: string; inMonth: boolean; dayNum: number }> {
  const firstDay = new Date(year, monthIndex0, 1);
  const startOffset = firstDay.getDay(); // 0=Sun
  const daysInMonth = getDaysInMonth(year, monthIndex0);
  const cells: Array<{ date: string; inMonth: boolean; dayNum: number }> = [];

  // Previous month tail
  const prevStart = new Date(year, monthIndex0, 1 - startOffset);
  for (let i = 0; i < startOffset; i++) {
    const d = new Date(prevStart.getFullYear(), prevStart.getMonth(), prevStart.getDate() + i);
    cells.push({ date: toLocalDateString(d), inMonth: false, dayNum: d.getDate() });
  }

  // Current month
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ date: `${year}-${pad2(monthIndex0 + 1)}-${pad2(day)}`, inMonth: true, dayNum: day });
  }

  // Next month head to fill complete weeks (35 or 42 cells)
  const remainder = cells.length % 7;
  const needed = remainder === 0 ? 0 : 7 - remainder;
  for (let i = 1; i <= needed; i++) {
    const d = new Date(year, monthIndex0 + 1, i);
    cells.push({ date: toLocalDateString(d), inMonth: false, dayNum: d.getDate() });
  }

  return cells;
}

export function safeFilenameDate(date: Date = new Date()): string {
  return toLocalDateString(date);
}
