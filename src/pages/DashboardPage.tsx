import React, { useMemo } from 'react';
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  FileDown,
  FileText,
  Play,
  Plus,
  Square,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MONTH_NAMES, MONTH_SHORT_NAMES, RELIEF_LABELS } from '../constants/defaults';
import {
  calculateMedicationStats,
  calculateMonthStats,
  severityLabel,
  severitySymbol,
} from '../utils/calculations';
import { formatDate, formatDuration, formatHoursDecimal, formatTime, shiftMonth, todayDateString } from '../utils/dateTime';
import { MigraineCalendar } from '../components/MigraineCalendar';
import { HorizontalRankList, SimpleBarChart, StackedSeverityChart } from '../components/Charts';

function deltaText(current: number, prev: number, suffix = ''): React.ReactNode {
  const diff = current - prev;
  if (Math.abs(diff) < 0.05) return <span className="text-muted">Same as prev mo</span>;
  const rounded = Number.isInteger(diff) ? Math.abs(diff) : Math.abs(diff).toFixed(1);
  return diff > 0 ? (
    <span style={{ color: 'var(--sev-severe-text)', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
      <TrendingUp size={12} /> +{rounded}
      {suffix} vs prev mo
    </span>
  ) : (
    <span style={{ color: 'var(--sev-manageable-text)', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
      <TrendingDown size={12} /> -{rounded}
      {suffix} vs prev mo
    </span>
  );
}

export const DashboardPage: React.FC = () => {
  const {
    attacks,
    checkIns,
    settings,
    selectedYear,
    selectedMonth,
    setSelectedYear,
    setSelectedMonth,
    openLogAttack,
    startOngoingAttack,
    endOngoingAttack,
    markDayMigraineFree,
    openCheckInModal,
    setActivePage,
    setViewingAttack,
    ongoingAttacks,
    isDemoMode,
    toggleDemoMode,
  } = useApp();

  const stats = useMemo(
    () => calculateMonthStats(attacks, checkIns, selectedYear, selectedMonth),
    [attacks, checkIns, selectedYear, selectedMonth],
  );

  const prev = useMemo(() => shiftMonth(selectedYear, selectedMonth, -1), [selectedYear, selectedMonth]);
  const prevStats = useMemo(
    () => calculateMonthStats(attacks, checkIns, prev.year, prev.monthIndex0),
    [attacks, checkIns, prev],
  );

  const yearMonthlySeries = useMemo(() => {
    return MONTH_SHORT_NAMES.map((label, idx) => {
      const m = calculateMonthStats(attacks, checkIns, selectedYear, idx);
      return {
        label,
        value: m.totalAttacks,
        manageable: m.manageableCount,
        moderate: m.moderateCount,
        severe: m.severeCount,
        unrated: m.unratedCount,
      };
    });
  }, [attacks, checkIns, selectedYear]);

  const monthAttacks = useMemo(() => {
    const prefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
    return attacks.filter((a) => a.startDate.startsWith(prefix)).slice(0, 6);
  }, [attacks, selectedYear, selectedMonth]);

  const medSummary = useMemo(() => calculateMedicationStats(attacks).slice(0, 5), [attacks]);

  const today = todayDateString();
  const hasTodayAttack = attacks.some((a) => a.startDate === today);

  return (
    <div className="stack-lg">
      {/* Month / Year Selector & Quick Actions */}
      <div className="card card-compact row-between">
        <div className="row" style={{ gap: '0.4rem' }}>
          <button
            type="button"
            className="btn btn-secondary btn-icon"
            aria-label="Previous month"
            onClick={() => {
              const p = shiftMonth(selectedYear, selectedMonth, -1);
              setSelectedYear(p.year);
              setSelectedMonth(p.monthIndex0);
            }}
          >
            <ChevronLeft size={18} />
          </button>
          <select
            className="select"
            style={{ width: 'auto', minHeight: 38 }}
            aria-label="Dashboard month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx}>
                {name}
              </option>
            ))}
          </select>
          <select
            className="select"
            style={{ width: 'auto', minHeight: 38 }}
            aria-label="Dashboard year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
          >
            {Array.from({ length: 12 }, (_, i) => new Date().getFullYear() + 1 - i).map((y) => (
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
              const n = shiftMonth(selectedYear, selectedMonth, 1);
              setSelectedYear(n.year);
              setSelectedMonth(n.monthIndex0);
            }}
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="row" style={{ gap: '0.45rem' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openLogAttack({ mode: 'full' })}>
            <Plus size={15} /> Log New Attack
          </button>
          {ongoingAttacks.length === 0 ? (
            <button type="button" className="btn btn-navy btn-sm" onClick={() => startOngoingAttack()}>
              <Play size={14} /> Start Attack Timer
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-navy btn-sm"
              onClick={async () => {
                const ended = await endOngoingAttack(ongoingAttacks[0].id);
                if (ended) setViewingAttack(ended);
              }}
            >
              <Square size={14} /> End Ongoing Attack
            </button>
          )}
          {!hasTodayAttack && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => markDayMigraineFree(today)}>
              <CalendarCheck size={15} /> Mark Migraine-Free Day
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => openCheckInModal(today)}>
            Daily Check-In
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActivePage('reports')}>
            <FileText size={15} /> View Monthly Report
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActivePage('reports')}>
            <FileDown size={15} /> Export Annual Report
          </button>
        </div>
      </div>

      {/* Empty Welcome Callout (real diary starts empty) */}
      {attacks.length === 0 && !isDemoMode && (
        <div className="alert alert-info row-between">
          <div>
            <strong>Welcome to Migraine Diary.</strong> Your personal diary starts empty and stores everything locally on your device. Click <em>Log New Attack</em> to record your first entry, or explore the app with clearly labeled fictional records in Demonstration Mode.
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleDemoMode(true)}>
            Try Demo Mode
          </button>
        </div>
      )}

      {/* 13 Summary KPI Cards */}
      <section aria-label="Monthly migraine statistics">
        <div className="grid-kpi">
          <div className="kpi-card tone-teal">
            <div className="kpi-label">Total Attacks</div>
            <div className="kpi-value">{stats.totalAttacks}</div>
            <div className="kpi-meta">{deltaText(stats.totalAttacks, prevStats.totalAttacks)}</div>
          </div>

          <div className="kpi-card tone-teal">
            <div className="kpi-label">Migraine Days</div>
            <div className="kpi-value">{stats.migraineDays}</div>
            <div className="kpi-meta">{deltaText(stats.migraineDays, prevStats.migraineDays)}</div>
          </div>

          <div className="kpi-card tone-free">
            <div className="kpi-label">Confirmed Free Days</div>
            <div className="kpi-value">{stats.confirmedMigraineFreeDays}</div>
            <div className="kpi-meta">{stats.unrecordedDays} unrecorded days</div>
          </div>

          <div className="kpi-card tone-manageable">
            <div className="kpi-label">Manageable [M]</div>
            <div className="kpi-value">{stats.manageableCount}</div>
            <div className="kpi-meta">Pain 1–{settings.severityThresholds.manageableMax}</div>
          </div>

          <div className="kpi-card tone-moderate">
            <div className="kpi-label">Moderate [MOD]</div>
            <div className="kpi-value">{stats.moderateCount}</div>
            <div className="kpi-meta">
              Pain {settings.severityThresholds.manageableMax + 1}–{settings.severityThresholds.moderateMax}
            </div>
          </div>

          <div className="kpi-card tone-severe">
            <div className="kpi-label">Severe [SEV]</div>
            <div className="kpi-value">{stats.severeCount}</div>
            <div className="kpi-meta">Pain {settings.severityThresholds.moderateMax + 1}–10</div>
          </div>

          <div className="kpi-card tone-prostrating">
            <div className="kpi-label">Prostrating</div>
            <div className="kpi-value">{stats.prostratingCount}</div>
            <div className="kpi-meta">Separate from pain scale</div>
          </div>

          <div className="kpi-card tone-prostrating">
            <div className="kpi-label">Completely Prostrating</div>
            <div className="kpi-value">{stats.completelyProstratingCount}</div>
            <div className="kpi-meta">User-reported attribute</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Avg Pain Intensity</div>
            <div className="kpi-value">{stats.avgPain !== null ? stats.avgPain.toFixed(1) : '—'}</div>
            <div className="kpi-meta">
              {stats.painSampleCount > 0 ? `From ${stats.painSampleCount} rated attack(s)` : 'No pain ratings'}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Avg Attack Duration</div>
            <div className="kpi-value">{formatDuration(stats.avgDurationMinutes)}</div>
            <div className="kpi-meta">
              {stats.durationSampleCount > 0 ? `From ${stats.durationSampleCount} timed attack(s)` : 'No durations'}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Total Migraine Hours</div>
            <div className="kpi-value">{formatHoursDecimal(stats.totalMigraineMinutes)}</div>
            <div className="kpi-meta">Non-overlapping hours</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Work Hours Missed</div>
            <div className="kpi-value">{stats.workHoursMissed.toFixed(1)}h</div>
            <div className="kpi-meta">{deltaText(stats.workHoursMissed, prevStats.workHoursMissed, 'h')}</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Medication Usage</div>
            <div className="kpi-value">{stats.medicationUsesCount}</div>
            <div className="kpi-meta">{stats.medicationUseDays} use day(s)</div>
          </div>
        </div>
      </section>

      {/* Main Split: Calendar + Recent Attacks */}
      <div className="grid-dashboard-main">
        <div className="card stack-sm">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title">
                {MONTH_NAMES[selectedMonth]} {selectedYear} Calendar
              </h2>
              <p className="card-subtitle">Click any date to view details or log an attack.</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActivePage('calendar')}>
              Open Full Calendar
            </button>
          </div>
          <MigraineCalendar
            year={selectedYear}
            monthIndex0={selectedMonth}
            attacks={attacks}
            checkIns={checkIns}
            thresholds={settings.severityThresholds}
            compact
            showHeader={false}
            onSelectDate={() => setActivePage('calendar')}
          />
        </div>

        <div className="card stack-sm">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2 className="card-title">Recent Attacks ({MONTH_NAMES[selectedMonth]})</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActivePage('diary')}>
              View Diary
            </button>
          </div>
          {monthAttacks.length === 0 ? (
            <div className="empty-state" style={{ padding: '1.5rem 1rem' }}>
              <p className="text-sm">No migraine attacks recorded in {MONTH_NAMES[selectedMonth]} {selectedYear}.</p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => openLogAttack({ mode: 'full' })}
              >
                <Plus size={14} /> Log Attack
              </button>
            </div>
          ) : (
            <div className="stack-sm">
              {monthAttacks.map((a) => {
                const badgeCls =
                  a.severity === 'severe'
                    ? 'badge-severe'
                    : a.severity === 'moderate'
                    ? 'badge-moderate'
                    : a.severity === 'manageable'
                    ? 'badge-manageable'
                    : 'badge-neutral';
                return (
                  <button
                    key={a.id}
                    type="button"
                    className="diary-card"
                    style={{ textAlign: 'left', width: '100%', borderColor: 'var(--border-subtle)' }}
                    onClick={() => setViewingAttack(a)}
                  >
                    <div className="row-between">
                      <span className="fw-600 text-sm">
                        {formatDate(a.startDate, settings.dateFormat)} • {formatTime(a.startTime, settings.timeFormat)}
                      </span>
                      <div className="row" style={{ gap: '0.3rem' }}>
                        <span className={`badge ${badgeCls}`}>
                          [{severitySymbol(a.severity)}] {severityLabel(a.severity)}
                        </span>
                        {a.prostrating.isProstrating === 'yes' && (
                          <span className="badge badge-prostrating">PRO</span>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-secondary">
                      Peak pain: <strong>{a.painPeak ?? '—'}/10</strong> • Duration:{' '}
                      <strong>{a.isOngoing ? 'Ongoing' : formatDuration(a.durationMinutes)}</strong>
                      {a.reliefOutcome ? ` • ${RELIEF_LABELS[a.reliefOutcome]}` : ''}
                    </div>
                    {a.remarks && (
                      <div className="text-xs text-muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {a.remarks}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid-2">
        <div className="card stack-sm">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2 className="card-title">{selectedYear} Monthly Frequency</h2>
            <span className="text-xs text-muted">Distinct attacks per month</span>
          </div>
          <SimpleBarChart
            data={yearMonthlySeries.map((m) => ({ label: m.label, value: m.value }))}
            ariaLabel={`${selectedYear} monthly migraine attack frequency`}
            emptyLabel={`No attacks recorded in ${selectedYear} yet.`}
          />
        </div>

        <div className="card stack-sm">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2 className="card-title">{selectedYear} Severity Breakdown</h2>
            <span className="text-xs text-muted">Prostrating tracked separately</span>
          </div>
          <StackedSeverityChart
            data={yearMonthlySeries}
            ariaLabel={`${selectedYear} monthly severity breakdown`}
          />
        </div>
      </div>

      {/* Bottom Row: Top Possible Triggers & Medication Effectiveness */}
      <div className="grid-2">
        <div className="card stack-sm">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2 className="card-title">Most Reported Possible Triggers</h2>
            <span className="text-xs text-muted">{MONTH_NAMES[selectedMonth]}</span>
          </div>
          <HorizontalRankList
            items={stats.topTriggers}
            barColor="var(--sev-moderate-solid)"
            emptyLabel="No possible triggers recorded this month."
          />
          <p className="text-xs text-muted">Suspected or possible triggers only — not confirmed medical causes.</p>
        </div>

        <div className="card stack-sm">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2 className="card-title">Medication Effectiveness Summary</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActivePage('medications')}>
              Manage
            </button>
          </div>
          {medSummary.length === 0 ? (
            <div className="text-muted text-sm">No medication uses logged yet.</div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Medication</th>
                    <th>Uses</th>
                    <th title="Complete or Significant relief">Good</th>
                    <th title="Partial or Temporary relief">Partial</th>
                    <th title="No relief or Symptoms worsened">None</th>
                  </tr>
                </thead>
                <tbody>
                  {medSummary.map((m) => (
                    <tr key={m.name}>
                      <td className="fw-600">{m.name}</td>
                      <td className="tabular">{m.uses}</td>
                      <td className="tabular">{m.completeCount + m.significantCount}</td>
                      <td className="tabular">{m.partialCount + m.temporaryCount}</td>
                      <td className="tabular">{m.noneCount + m.worsenedCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
