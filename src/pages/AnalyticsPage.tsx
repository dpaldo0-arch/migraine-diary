import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { MONTH_SHORT_NAMES } from '../constants/defaults';
import {
  attackOverlapsRange,
  calculateMedicationStats,
  calculateMonthStats,
  calculatePeriodStats,
  getDayOfWeekDistribution,
  getTimeOfDayDistribution,
} from '../utils/calculations';
import {
  formatDuration,
  formatHoursDecimal,
  getMonthRange,
  getYearRange,
  shiftMonth,
  toLocalDateString,
} from '../utils/dateTime';
import { HorizontalRankList, SimpleBarChart, StackedSeverityChart } from '../components/Charts';

type DatePreset = 'current_month' | 'prev_month' | 'last_3' | 'last_6' | 'last_12' | 'year' | 'custom';

export const AnalyticsPage: React.FC = () => {
  const { attacks, checkIns, selectedYear } = useApp();
  const now = new Date();

  const [preset, setPreset] = useState<DatePreset>('last_12');
  const [customStart, setCustomStart] = useState(`${now.getFullYear()}-01-01`);
  const [customEnd, setCustomEnd] = useState(toLocalDateString(now));

  const range = useMemo(() => {
    if (preset === 'current_month') {
      const r = getMonthRange(now.getFullYear(), now.getMonth());
      return { startDate: r.startDate, endDate: r.endDate, label: 'Current Month' };
    }
    if (preset === 'prev_month') {
      const p = shiftMonth(now.getFullYear(), now.getMonth(), -1);
      const r = getMonthRange(p.year, p.monthIndex0);
      return { startDate: r.startDate, endDate: r.endDate, label: 'Previous Month' };
    }
    if (preset === 'last_3' || preset === 'last_6' || preset === 'last_12') {
      const months = preset === 'last_3' ? 3 : preset === 'last_6' ? 6 : 12;
      const startObj = shiftMonth(now.getFullYear(), now.getMonth(), -(months - 1));
      const s = getMonthRange(startObj.year, startObj.monthIndex0);
      const e = getMonthRange(now.getFullYear(), now.getMonth());
      return { startDate: s.startDate, endDate: e.endDate, label: `Last ${months} Months` };
    }
    if (preset === 'year') {
      const y = getYearRange(selectedYear);
      return { startDate: y.startDate, endDate: y.endDate, label: `Calendar Year ${selectedYear}` };
    }
    return { startDate: customStart, endDate: customEnd, label: `${customStart} to ${customEnd}` };
  }, [preset, customStart, customEnd, selectedYear]);

  const periodStats = useMemo(
    () => calculatePeriodStats(attacks, checkIns, range.startDate, range.endDate),
    [attacks, checkIns, range],
  );

  const rangeAttacks = useMemo(
    () => attacks.filter((a) => attackOverlapsRange(a, range.startDate, range.endDate)),
    [attacks, range],
  );

  const monthlySeries = useMemo(() => {
    const startYear = Number(range.startDate.slice(0, 4));
    const startMonth = Number(range.startDate.slice(5, 7)) - 1;
    const endYear = Number(range.endDate.slice(0, 4));
    const endMonth = Number(range.endDate.slice(5, 7)) - 1;
    const list = [];
    let y = startYear;
    let m = startMonth;
    let guard = 0;
    while ((y < endYear || (y === endYear && m <= endMonth)) && guard < 24) {
      const s = calculateMonthStats(attacks, checkIns, y, m);
      list.push({
        label: startYear === endYear ? MONTH_SHORT_NAMES[m] : `${MONTH_SHORT_NAMES[m]} ${String(y).slice(2)}`,
        attacks: s.totalAttacks,
        migraineDays: s.migraineDays,
        manageable: s.manageableCount,
        moderate: s.moderateCount,
        severe: s.severeCount,
        unrated: s.unratedCount,
        prostrating: s.prostratingCount,
        completelyProstrating: s.completelyProstratingCount,
        avgPain: s.avgPain ?? 0,
        hours: Number((s.totalMigraineMinutes / 60).toFixed(1)),
        workMissed: s.workHoursMissed,
        schoolMissed: s.schoolHoursMissed,
      });
      const next = shiftMonth(y, m, 1);
      y = next.year;
      m = next.monthIndex0;
      guard++;
    }
    return list;
  }, [attacks, checkIns, range]);

  const timeOfDay = useMemo(() => getTimeOfDayDistribution(rangeAttacks), [rangeAttacks]);
  const dayOfWeek = useMemo(() => getDayOfWeekDistribution(rangeAttacks), [rangeAttacks]);
  const medStats = useMemo(() => calculateMedicationStats(rangeAttacks), [rangeAttacks]);

  return (
    <div className="stack-lg">
      {/* Filter Bar */}
      <div className="card card-compact row-between">
        <div className="row" style={{ gap: '0.5rem' }}>
          <label className="form-label" htmlFor="analytics-range">Date Range:</label>
          <select
            id="analytics-range"
            className="select"
            style={{ width: 'auto' }}
            value={preset}
            onChange={(e) => setPreset(e.target.value as DatePreset)}
          >
            <option value="current_month">Current month</option>
            <option value="prev_month">Previous month</option>
            <option value="last_3">Last 3 months</option>
            <option value="last_6">Last 6 months</option>
            <option value="last_12">Last 12 months</option>
            <option value="year">Calendar year ({selectedYear})</option>
            <option value="custom">Custom date range</option>
          </select>
          {preset === 'custom' && (
            <>
              <input type="date" className="input" style={{ width: 'auto' }} value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
              <span className="text-muted text-sm">to</span>
              <input type="date" className="input" style={{ width: 'auto' }} value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
            </>
          )}
        </div>
        <span className="text-xs text-muted">
          Showing: <strong>{range.label}</strong> ({range.startDate} – {range.endDate})
        </span>
      </div>

      {/* Distinctions Notice */}
      <div className="alert alert-info text-xs">
        <div>
          <strong>Interpretation Notes:</strong> Total attacks ({periodStats.totalAttacks}) differ from unique migraine days ({periodStats.migraineDays}) when multiple attacks happen on one date or cross midnight. Pain severity is separate from prostrating status / functional impairment. Confirmed migraine-free days ({periodStats.confirmedMigraineFreeDays}) exclude unrecorded days ({periodStats.unrecordedDays}). Reported triggers represent possible associations, not medically established causes.
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid-kpi">
        <div className="kpi-card tone-teal">
          <div className="kpi-label">Total Attacks</div>
          <div className="kpi-value">{periodStats.totalAttacks}</div>
        </div>
        <div className="kpi-card tone-teal">
          <div className="kpi-label">Migraine Days</div>
          <div className="kpi-value">{periodStats.migraineDays}</div>
        </div>
        <div className="kpi-card tone-free">
          <div className="kpi-label">Confirmed Free</div>
          <div className="kpi-value">{periodStats.confirmedMigraineFreeDays}</div>
          <div className="kpi-meta">{periodStats.unrecordedDays} unrecorded</div>
        </div>
        <div className="kpi-card tone-prostrating">
          <div className="kpi-label">Prostrating</div>
          <div className="kpi-value">{periodStats.prostratingCount}</div>
          <div className="kpi-meta">{periodStats.completelyProstratingCount} completely</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Avg Pain</div>
          <div className="kpi-value">{periodStats.avgPain !== null ? periodStats.avgPain.toFixed(1) : '—'}</div>
          <div className="kpi-meta">n={periodStats.painSampleCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Avg Duration</div>
          <div className="kpi-value">{formatDuration(periodStats.avgDurationMinutes)}</div>
          <div className="kpi-meta">n={periodStats.durationSampleCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Migraine Hours</div>
          <div className="kpi-value">{formatHoursDecimal(periodStats.totalMigraineMinutes)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Work / School Missed</div>
          <div className="kpi-value">{periodStats.workHoursMissed.toFixed(1)}h / {periodStats.schoolHoursMissed.toFixed(1)}h</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid-2">
        <div className="card stack-sm">
          <h3 className="card-title">Monthly Migraine Attack Frequency</h3>
          <SimpleBarChart data={monthlySeries.map((m) => ({ label: m.label, value: m.attacks }))} ariaLabel="Monthly migraine attack frequency" />
        </div>
        <div className="card stack-sm">
          <h3 className="card-title">Monthly Unique Migraine Days</h3>
          <SimpleBarChart
            data={monthlySeries.map((m) => ({ label: m.label, value: m.migraineDays }))}
            barColor="var(--color-navy-700)"
            ariaLabel="Monthly unique migraine days"
          />
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack-sm">
          <h3 className="card-title">Severity Breakdown by Month</h3>
          <StackedSeverityChart data={monthlySeries} ariaLabel="Severity breakdown by month" />
        </div>
        <div className="card stack-sm">
          <h3 className="card-title">Prostrating &amp; Completely Prostrating Attacks</h3>
          <SimpleBarChart
            data={monthlySeries.map((m) => ({ label: m.label, value: m.prostrating }))}
            barColor="var(--sev-prostrating-solid)"
            ariaLabel="Prostrating attacks by month"
          />
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack-sm">
          <h3 className="card-title">Total Migraine Hours (Non-overlapping)</h3>
          <SimpleBarChart
            data={monthlySeries.map((m) => ({ label: m.label, value: m.hours }))}
            unit="h"
            barColor="var(--color-teal-700)"
            ariaLabel="Total migraine hours per month"
          />
        </div>
        <div className="card stack-sm">
          <h3 className="card-title">Work Hours Missed</h3>
          <SimpleBarChart
            data={monthlySeries.map((m) => ({ label: m.label, value: m.workMissed }))}
            unit="h"
            barColor="var(--sev-severe-solid)"
            ariaLabel="Work hours missed per month"
          />
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack-sm">
          <h3 className="card-title">Average Pain Intensity by Month</h3>
          <SimpleBarChart
            data={monthlySeries.map((m) => ({ label: m.label, value: Number(m.avgPain.toFixed(1)) }))}
            barColor="var(--sev-moderate-solid)"
            ariaLabel="Average pain intensity per month"
          />
        </div>
        <div className="card stack-sm">
          <h3 className="card-title">Time of Day Attacks Begin</h3>
          <SimpleBarChart data={timeOfDay.map((b) => ({ label: b.label, value: b.count }))} ariaLabel="Attacks by time of day" />
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack-sm">
          <h3 className="card-title">Day of Week Distribution</h3>
          <SimpleBarChart data={dayOfWeek.map((b) => ({ label: b.label, value: b.count }))} barColor="var(--color-navy-600)" ariaLabel="Attacks by day of week" />
        </div>
        <div className="card stack-sm">
          <h3 className="card-title">Medication Usage</h3>
          <HorizontalRankList
            items={medStats.map((m) => ({ name: m.name, count: m.uses, sublabel: `${m.useDays} day(s)` }))}
            emptyLabel="No medication usage recorded in range."
          />
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack-sm">
          <h3 className="card-title">Most Reported Symptoms</h3>
          <HorizontalRankList items={periodStats.topSymptoms} barColor="var(--color-teal-600)" maxItems={10} />
        </div>
        <div className="card stack-sm">
          <h3 className="card-title">Most Reported Possible Triggers</h3>
          <HorizontalRankList items={periodStats.topTriggers} barColor="var(--sev-moderate-solid)" maxItems={10} />
          <p className="text-xs text-muted">Possible associations only — not established medical causes.</p>
        </div>
      </div>
    </div>
  );
};
