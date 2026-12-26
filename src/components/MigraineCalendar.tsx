import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DailyCheckIn, MigraineAttack, SeverityThresholds } from '../types/models';
import { MONTH_NAMES, WEEKDAY_SHORT_NAMES } from '../constants/defaults';
import { getCalendarGridDates, shiftMonth, todayDateString } from '../utils/dateTime';
import { getDaySummary, severitySymbol } from '../utils/calculations';

interface MigraineCalendarProps {
  year: number;
  monthIndex0: number;
  attacks: MigraineAttack[];
  checkIns: DailyCheckIn[];
  thresholds: SeverityThresholds;
  selectedDate?: string | null;
  compact?: boolean;
  onSelectDate: (dateStr: string) => void;
  onChangeMonth?: (year: number, monthIndex0: number) => void;
  showHeader?: boolean;
  showLegend?: boolean;
}

export const MigraineCalendar: React.FC<MigraineCalendarProps> = ({
  year,
  monthIndex0,
  attacks,
  checkIns,
  thresholds,
  selectedDate,
  compact = false,
  onSelectDate,
  onChangeMonth,
  showHeader = true,
  showLegend = true,
}) => {
  const today = todayDateString();
  const cells = useMemo(() => getCalendarGridDates(year, monthIndex0), [year, monthIndex0]);

  const yearOptions = useMemo(() => {
    const cur = new Date().getFullYear();
    const list: number[] = [];
    for (let y = cur + 2; y >= cur - 10; y--) list.push(y);
    if (!list.includes(year)) list.push(year);
    return list.sort((a, b) => b - a);
  }, [year]);

  return (
    <div className="stack-sm">
      {showHeader && onChangeMonth && (
        <div className="row-between">
          <div className="row" style={{ gap: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              aria-label="Previous month"
              onClick={() => {
                const prev = shiftMonth(year, monthIndex0, -1);
                onChangeMonth(prev.year, prev.monthIndex0);
              }}
            >
              <ChevronLeft size={18} />
            </button>
            <select
              className="select"
              style={{ width: 'auto', minHeight: 38, padding: '0.25rem 0.6rem' }}
              aria-label="Select month"
              value={monthIndex0}
              onChange={(e) => onChangeMonth(year, Number(e.target.value))}
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx}>
                  {name}
                </option>
              ))}
            </select>
            <select
              className="select"
              style={{ width: 'auto', minHeight: 38, padding: '0.25rem 0.6rem' }}
              aria-label="Select year"
              value={year}
              onChange={(e) => onChangeMonth(Number(e.target.value), monthIndex0)}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              aria-label="Next month"
              onClick={() => {
                const next = shiftMonth(year, monthIndex0, 1);
                onChangeMonth(next.year, next.monthIndex0);
              }}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              const now = new Date();
              onChangeMonth(now.getFullYear(), now.getMonth());
              onSelectDate(today);
            }}
          >
            Jump to Today
          </button>
        </div>
      )}

      <div>
        <div className="calendar-weekdays">
          {WEEKDAY_SHORT_NAMES.map((d) => (
            <div key={d} className="calendar-weekday">
              {d}
            </div>
          ))}
        </div>

        <div className="calendar-grid" role="grid" aria-label={`${MONTH_NAMES[monthIndex0]} ${year} migraine calendar`}>
          {cells.map((cell) => {
            const summary = getDaySummary(cell.date, attacks, checkIns);
            const hasAttacks = summary.attacks.length > 0;
            const statusClass = hasAttacks
              ? `status-${summary.highestSeverity || 'unrated'}`
              : summary.confirmedMigraineFree
              ? 'status-free'
              : '';
            const isToday = cell.date === today;
            const isSelected = selectedDate === cell.date;

            const ariaParts = [cell.date];
            if (hasAttacks) {
              ariaParts.push(`${summary.attacks.length} attack${summary.attacks.length > 1 ? 's' : ''}`);
              ariaParts.push(`highest ${summary.highestSeverity || 'unrated'}`);
              if (summary.hasProstrating) ariaParts.push('prostrating');
              if (summary.hasOngoing) ariaParts.push('ongoing');
            } else if (summary.confirmedMigraineFree) {
              ariaParts.push('confirmed migraine-free');
            } else {
              ariaParts.push('no recorded data');
            }

            return (
              <button
                key={cell.date}
                type="button"
                data-date={cell.date}
                className={`calendar-day ${compact ? 'compact' : ''} ${!cell.inMonth ? 'outside' : ''} ${statusClass} ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`}
                aria-label={ariaParts.join(', ')}
                onClick={() => onSelectDate(cell.date)}
              >
                <div className="row-between" style={{ width: '100%', gap: 2 }}>
                  <span className="calendar-day-num">{cell.dayNum}</span>
                  {hasAttacks && !compact && (
                    <span className="text-xs fw-600" style={{ fontSize: '0.62rem' }}>
                      [{severitySymbol(summary.highestSeverity || 'unrated')}]
                    </span>
                  )}
                </div>
                <div className="calendar-day-indicators">
                  {hasAttacks ? (
                    <>
                      <span className="calendar-pill count">
                        {summary.attacks.length} {summary.attacks.length === 1 ? 'atk' : 'atks'}
                        {summary.hasOngoing ? ' • Live' : ''}
                      </span>
                      {summary.hasProstrating && (
                        <span className="calendar-pill prostrating">
                          {summary.hasCompletelyProstrating ? 'CPRO' : 'PRO'}
                        </span>
                      )}
                    </>
                  ) : summary.confirmedMigraineFree ? (
                    <span className="calendar-pill" style={{ color: 'var(--sev-free-text)' }}>
                      {compact ? 'MF' : '[MF]'}
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {showLegend && (
        <div className="calendar-legend" aria-label="Calendar legend">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--sev-manageable-bg)', borderColor: 'var(--sev-manageable-border)' }} />
            Manageable [M] (1–{thresholds.manageableMax})
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--sev-moderate-bg)', borderColor: 'var(--sev-moderate-border)' }} />
            Moderate [MOD] ({thresholds.manageableMax + 1}–{thresholds.moderateMax})
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--sev-severe-bg)', borderColor: 'var(--sev-severe-border)' }} />
            Severe [SEV] ({thresholds.moderateMax + 1}–10)
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--sev-prostrating-solid)' }} />
            Prostrating [PRO / CPRO]
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--sev-free-bg)', borderColor: 'var(--sev-free-border)' }} />
            Confirmed Migraine-Free [MF]
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }} />
            No Recorded Info
          </span>
        </div>
      )}
    </div>
  );
};
