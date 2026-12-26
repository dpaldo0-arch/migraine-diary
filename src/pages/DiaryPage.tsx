import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  Plus,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MONTH_NAMES, RELIEF_LABELS } from '../constants/defaults';
import {
  attackOverlapsRange,
  calculateMonthStats,
  severityLabel,
  severitySymbol,
} from '../utils/calculations';
import {
  formatDate,
  formatDuration,
  formatHoursDecimal,
  formatTime,
  getMonthRange,
  shiftMonth,
} from '../utils/dateTime';
import { buildAttacksCsv, triggerBrowserDownload } from '../utils/export';

type DiaryFilter =
  | 'all'
  | 'manageable'
  | 'moderate'
  | 'severe'
  | 'prostrating'
  | 'ongoing'
  | 'work_school';

export const DiaryPage: React.FC = () => {
  const {
    attacks,
    checkIns,
    settings,
    selectedYear,
    selectedMonth,
    setSelectedYear,
    setSelectedMonth,
    openLogAttack,
    setViewingAttack,
    removeAttack,
    showToast,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<DiaryFilter>('all');
  const [filterMed, setFilterMed] = useState('');
  const [filterTrigger, setFilterTrigger] = useState('');
  const [filterSymptom, setFilterSymptom] = useState('');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const monthRange = useMemo(() => getMonthRange(selectedYear, selectedMonth), [selectedYear, selectedMonth]);

  const monthStats = useMemo(
    () => calculateMonthStats(attacks, checkIns, selectedYear, selectedMonth),
    [attacks, checkIns, selectedYear, selectedMonth],
  );

  const monthAttacks = useMemo(() => {
    return attacks.filter((a) => attackOverlapsRange(a, monthRange.startDate, monthRange.endDate));
  }, [attacks, monthRange]);

  const uniqueMeds = useMemo(
    () => Array.from(new Set(monthAttacks.flatMap((a) => a.medications.map((m) => m.name)))).sort(),
    [monthAttacks],
  );
  const uniqueTriggers = useMemo(
    () => Array.from(new Set(monthAttacks.flatMap((a) => a.possibleTriggers))).sort(),
    [monthAttacks],
  );
  const uniqueSymptoms = useMemo(
    () => Array.from(new Set(monthAttacks.flatMap((a) => a.symptoms))).sort(),
    [monthAttacks],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthAttacks
      .filter((a) => {
        if (filterType === 'manageable' && a.severity !== 'manageable') return false;
        if (filterType === 'moderate' && a.severity !== 'moderate') return false;
        if (filterType === 'severe' && a.severity !== 'severe') return false;
        if (filterType === 'prostrating' && a.prostrating.isProstrating !== 'yes') return false;
        if (filterType === 'ongoing' && !a.isOngoing) return false;
        if (
          filterType === 'work_school' &&
          !((a.functionalImpairment.workHoursMissed ?? 0) > 0 || (a.functionalImpairment.schoolHoursMissed ?? 0) > 0 || a.functionalImpairment.impacts.some((i) => i.toLowerCase().includes('work') || i.toLowerCase().includes('school')))
        ) {
          return false;
        }
        if (filterMed && !a.medications.some((m) => m.name === filterMed)) return false;
        if (filterTrigger && !a.possibleTriggers.includes(filterTrigger)) return false;
        if (filterSymptom && !a.symptoms.includes(filterSymptom)) return false;
        if (q) {
          const hay = [
            a.code,
            a.startDate,
            a.remarks,
            a.symptoms.join(' '),
            a.possibleTriggers.join(' '),
            a.medications.map((m) => m.name).join(' '),
            a.functionalImpairment.impacts.join(' '),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (sortDir === 'desc' ? b.startTimestamp - a.startTimestamp : a.startTimestamp - b.startTimestamp));
  }, [monthAttacks, filterType, filterMed, filterTrigger, filterSymptom, searchQuery, sortDir]);

  const handleExportCsv = () => {
    const csv = buildAttacksCsv(filtered, settings.dateFormat, settings.timeFormat);
    const filename = `Migraine_Diary_${MONTH_NAMES[selectedMonth]}_${selectedYear}.csv`;
    triggerBrowserDownload(csv, filename, 'text/csv;charset=utf-8');
    showToast(`Exported ${filename}`, 'success');
  };

  return (
    <div className="stack">
      {/* Header Controls */}
      <div className="card card-compact row-between no-print">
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
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
          >
            {MONTH_NAMES.map((m, idx) => (
              <option key={m} value={idx}>
                {m}
              </option>
            ))}
          </select>
          <select
            className="select"
            style={{ width: 'auto', minHeight: 38 }}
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
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
            <Download size={15} /> Export CSV
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
            <Printer size={15} /> Print Month
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openLogAttack({ mode: 'full' })}>
            <Plus size={15} /> Log Attack
          </button>
        </div>
      </div>

      {/* Monthly Statistical Summary Bar */}
      <div className="grid-kpi">
        <div className="kpi-card">
          <div className="kpi-label">Attacks</div>
          <div className="kpi-value">{monthStats.totalAttacks}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Migraine Days</div>
          <div className="kpi-value">{monthStats.migraineDays}</div>
        </div>
        <div className="kpi-card tone-prostrating">
          <div className="kpi-label">Prostrating</div>
          <div className="kpi-value">{monthStats.prostratingCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Avg Pain</div>
          <div className="kpi-value">{monthStats.avgPain !== null ? monthStats.avgPain.toFixed(1) : '—'}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Hours</div>
          <div className="kpi-value">{formatHoursDecimal(monthStats.totalMigraineMinutes)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Work Missed</div>
          <div className="kpi-value">{monthStats.workHoursMissed.toFixed(1)}h</div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="card card-compact stack-sm no-print">
        <div className="row" style={{ gap: '0.6rem' }}>
          <div style={{ position: 'relative', flex: '1 1 220px' }}>
            <Search size={16} style={{ position: 'absolute', left: 10, top: 13, color: 'var(--text-muted)' }} />
            <input
              type="search"
              className="input"
              style={{ paddingLeft: '2.1rem' }}
              placeholder="Search remarks, symptoms, meds, triggers, ID…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <select className="select" style={{ width: 'auto' }} value={filterType} onChange={(e) => setFilterType(e.target.value as DiaryFilter)}>
            <option value="all">All attacks</option>
            <option value="manageable">Manageable</option>
            <option value="moderate">Moderate</option>
            <option value="severe">Severe</option>
            <option value="prostrating">Prostrating (VA Terms)</option>
            <option value="ongoing">Ongoing</option>
            <option value="work_school">Affecting work or school</option>
          </select>
          <select className="select" style={{ width: 'auto' }} value={filterMed} onChange={(e) => setFilterMed(e.target.value)}>
            <option value="">All medications</option>
            {uniqueMeds.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select className="select" style={{ width: 'auto' }} value={filterTrigger} onChange={(e) => setFilterTrigger(e.target.value)}>
            <option value="">All possible triggers</option>
            {uniqueTriggers.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select className="select" style={{ width: 'auto' }} value={filterSymptom} onChange={(e) => setFilterSymptom(e.target.value)}>
            <option value="">All symptoms</option>
            {uniqueSymptoms.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
          >
            Sort: {sortDir === 'desc' ? 'Newest' : 'Oldest'}
          </button>
        </div>
      </div>

      {/* Confirm delete alert */}
      {pendingDeleteId && (
        <div className="alert alert-danger row-between no-print">
          <span>Delete this migraine record permanently? This action cannot be undone.</span>
          <div className="row" style={{ gap: '0.45rem' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPendingDeleteId(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={async () => {
                await removeAttack(pendingDeleteId);
                setPendingDeleteId(null);
              }}
            >
              Confirm Delete
            </button>
          </div>
        </div>
      )}

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="card empty-state">
          <p>
            No migraine records match {MONTH_NAMES[selectedMonth]} {selectedYear}
            {searchQuery || filterType !== 'all' || filterMed || filterTrigger || filterSymptom ? ' with the active filters.' : '.'}
          </p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openLogAttack({ mode: 'full' })}>
            <Plus size={14} /> Log Attack
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="table-wrap desktop-only">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Duration</th>
                  <th>Symptoms</th>
                  <th>Possible Triggers</th>
                  <th>Medications</th>
                  <th>Relief</th>
                  <th>Pain</th>
                  <th>Severity</th>
                  <th>Prostrating</th>
                  <th>Functional Impact</th>
                  <th>Remarks</th>
                  <th className="no-print">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => {
                  const badgeCls =
                    a.severity === 'severe'
                      ? 'badge-severe'
                      : a.severity === 'moderate'
                      ? 'badge-moderate'
                      : a.severity === 'manageable'
                      ? 'badge-manageable'
                      : 'badge-neutral';
                  const proLabel =
                    a.prostrating.isProstrating === 'yes'
                      ? 'Yes'
                      : a.prostrating.isProstrating === 'no'
                      ? 'No'
                      : a.prostrating.isProstrating === 'unsure'
                      ? 'Unsure'
                      : '—';
                  return (
                    <tr key={a.id}>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div className="fw-600">{formatDate(a.startDate, settings.dateFormat)}</div>
                        <div className="text-xs text-muted text-mono">{a.code}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatTime(a.startTime, settings.timeFormat)}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {a.isOngoing ? 'Ongoing' : a.endTime ? formatTime(a.endTime, settings.timeFormat) : '—'}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{a.isOngoing ? 'Live' : formatDuration(a.durationMinutes)}</td>
                      <td style={{ maxWidth: 160 }}>{a.symptoms.length > 0 ? a.symptoms.join(', ') : '—'}</td>
                      <td style={{ maxWidth: 150 }}>{a.possibleTriggers.length > 0 ? a.possibleTriggers.join(', ') : '—'}</td>
                      <td style={{ maxWidth: 150 }}>
                        {a.medications.length > 0
                          ? a.medications.map((m) => `${m.name}${m.dosage ? ` ${m.dosage}${m.unit}` : ''}`).join(', ')
                          : '—'}
                      </td>
                      <td>{a.reliefOutcome ? RELIEF_LABELS[a.reliefOutcome] : '—'}</td>
                      <td className="tabular">{a.painPeak !== null ? `${a.painPeak}/10` : '—'}</td>
                      <td>
                        <span className={`badge ${badgeCls}`}>
                          [{severitySymbol(a.severity)}] {severityLabel(a.severity)}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {a.prostrating.isProstrating === 'yes' ? (
                          <span className="badge badge-prostrating">[PRO] Yes</span>
                        ) : (
                          <span className="text-xs text-muted">{proLabel}</span>
                        )}
                      </td>
                      <td style={{ maxWidth: 170 }}>
                        {a.functionalImpairment.impacts.join(', ') || '—'}
                        {a.functionalImpairment.workHoursMissed ? ` (${a.functionalImpairment.workHoursMissed}h work missed)` : ''}
                      </td>
                      <td style={{ maxWidth: 220, whiteSpace: 'pre-wrap' }}>{a.remarks || '—'}</td>
                      <td className="no-print" style={{ whiteSpace: 'nowrap' }}>
                        <div className="row" style={{ gap: '0.2rem' }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            title="View full record"
                            aria-label="View"
                            onClick={() => setViewingAttack(a)}
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            title="Edit record"
                            aria-label="Edit"
                            onClick={() => openLogAttack({ mode: 'full', editingAttack: a })}
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            title="Delete record"
                            aria-label="Delete"
                            onClick={() => setPendingDeleteId(a.id)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Expandable Cards */}
          <div className="stack-sm mobile-only">
            {filtered.map((a) => {
              const badgeCls =
                a.severity === 'severe'
                  ? 'badge-severe'
                  : a.severity === 'moderate'
                  ? 'badge-moderate'
                  : a.severity === 'manageable'
                  ? 'badge-manageable'
                  : 'badge-neutral';
              return (
                <div key={a.id} className="diary-card">
                  <div className="row-between">
                    <div>
                      <strong className="text-sm">
                        {formatDate(a.startDate, settings.dateFormat)} • {formatTime(a.startTime, settings.timeFormat)}
                      </strong>
                      <div className="text-xs text-muted text-mono">{a.code}</div>
                    </div>
                    <div className="row" style={{ gap: '0.3rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <span className={`badge ${badgeCls}`}>
                        [{severitySymbol(a.severity)}] {severityLabel(a.severity)} • {a.painPeak ?? '—'}/10
                      </span>
                      {a.prostrating.isProstrating === 'yes' && (
                        <span className="badge badge-prostrating">[PRO]</span>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-secondary">
                    Duration: <strong>{a.isOngoing ? 'Ongoing' : formatDuration(a.durationMinutes)}</strong>
                    {a.reliefOutcome ? ` • Relief: ${RELIEF_LABELS[a.reliefOutcome]}` : ''}
                  </div>
                  {a.symptoms.length > 0 && <div className="text-xs"><strong>Symptoms:</strong> {a.symptoms.join(', ')}</div>}
                  {a.medications.length > 0 && (
                    <div className="text-xs">
                      <strong>Meds:</strong> {a.medications.map((m) => `${m.name} ${m.dosage}${m.unit}`).join(', ')}
                    </div>
                  )}
                  {a.remarks && <div className="text-xs text-muted" style={{ whiteSpace: 'pre-wrap' }}>{a.remarks}</div>}
                  <div className="row" style={{ gap: '0.4rem', marginTop: '0.25rem' }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setViewingAttack(a)}>
                      View
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => openLogAttack({ mode: 'full', editingAttack: a })}
                    >
                      Edit
                    </button>
                    <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setPendingDeleteId(a.id)}>
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
