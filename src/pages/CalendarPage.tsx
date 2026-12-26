import React, { useMemo, useState } from 'react';
import { CalendarCheck, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MigraineCalendar } from '../components/MigraineCalendar';
import { getDaySummary, severityLabel, severitySymbol } from '../utils/calculations';
import { formatDate, formatDuration, formatTime, todayDateString } from '../utils/dateTime';
import { RELIEF_LABELS } from '../constants/defaults';

export const CalendarPage: React.FC = () => {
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
    markDayMigraineFree,
    removeCheckIn,
    openCheckInModal,
  } = useApp();

  const [selectedDate, setSelectedDate] = useState<string>(todayDateString());

  const daySummary = useMemo(
    () => getDaySummary(selectedDate, attacks, checkIns),
    [selectedDate, attacks, checkIns],
  );

  return (
    <div className="grid-dashboard-main">
      <div className="card">
        <MigraineCalendar
          year={selectedYear}
          monthIndex0={selectedMonth}
          attacks={attacks}
          checkIns={checkIns}
          thresholds={settings.severityThresholds}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          onChangeMonth={(y, m) => {
            setSelectedYear(y);
            setSelectedMonth(m);
          }}
        />
      </div>

      <div className="card stack">
        <div className="row-between">
          <div>
            <h2>{formatDate(selectedDate, settings.dateFormat)}</h2>
            <p className="text-xs text-muted">
              {daySummary.attacks.length > 0
                ? `${daySummary.attacks.length} recorded attack(s)`
                : daySummary.confirmedMigraineFree
                ? 'Confirmed migraine-free day'
                : 'No recorded information for this date'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => openLogAttack({ mode: 'full', presetDate: selectedDate })}
          >
            <Plus size={15} /> Add Attack
          </button>
        </div>

        {daySummary.attacks.length === 0 ? (
          <div className="stack-sm">
            <div className="empty-state" style={{ padding: '1.5rem 1rem' }}>
              <p className="text-sm">
                {daySummary.confirmedMigraineFree
                  ? 'You confirmed this day was migraine-free.'
                  : 'Missing diary entries are never assumed to be migraine-free.'}
              </p>
              <div className="row" style={{ justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openLogAttack({ mode: 'full', presetDate: selectedDate })}
                >
                  Log Attack on Date
                </button>
                {!daySummary.confirmedMigraineFree && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => markDayMigraineFree(selectedDate)}
                  >
                    <CalendarCheck size={15} /> Mark Migraine-Free
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="stack-sm">
            {daySummary.attacks.map((a) => {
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
                  style={{ width: '100%', textAlign: 'left' }}
                  onClick={() => setViewingAttack(a)}
                >
                  <div className="row-between">
                    <strong className="text-sm">{a.code}</strong>
                    <div className="row" style={{ gap: '0.3rem' }}>
                      <span className={`badge ${badgeCls}`}>
                        [{severitySymbol(a.severity)}] {severityLabel(a.severity)}
                      </span>
                      {a.prostrating.isProstrating === 'yes' && (
                        <span className="badge badge-prostrating">
                          {a.prostrating.isCompletelyProstrating === 'yes' ? 'CPRO' : 'PRO'}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-secondary">
                    Start: {formatDate(a.startDate, settings.dateFormat)} {formatTime(a.startTime, settings.timeFormat)}
                    {a.endDate ? ` → ${formatDate(a.endDate, settings.dateFormat)} ${formatTime(a.endTime, settings.timeFormat)}` : a.isOngoing ? ' (Ongoing)' : ''}
                  </div>
                  <div className="text-xs text-secondary">
                    Pain: <strong>{a.painPeak ?? '—'}/10</strong> • Duration:{' '}
                    <strong>{a.isOngoing ? 'Ongoing' : formatDuration(a.durationMinutes)}</strong>
                    {a.reliefOutcome ? ` • ${RELIEF_LABELS[a.reliefOutcome]}` : ''}
                  </div>
                  {a.symptoms.length > 0 && (
                    <div className="text-xs text-muted">Symptoms: {a.symptoms.join(', ')}</div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <hr className="divider" />

        <div className="stack-sm">
          <div className="row-between">
            <h3 className="text-sm">Daily Health Check-In</h3>
            <div className="row" style={{ gap: '0.35rem' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => openCheckInModal(selectedDate)}
              >
                {daySummary.checkIn ? 'Edit Check-In' : 'Add Check-In'}
              </button>
              {daySummary.checkIn && (
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  aria-label="Delete check-in"
                  onClick={() => removeCheckIn(selectedDate)}
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          </div>
          {daySummary.checkIn ? (
            <div className="text-xs text-secondary stack-sm" style={{ gap: '0.2rem' }}>
              <div>
                Sleep: {daySummary.checkIn.sleepHours ?? '—'}h ({daySummary.checkIn.sleepQuality ?? '—'}) • Stress:{' '}
                {daySummary.checkIn.stressLevel ?? '—'} • Hydration: {daySummary.checkIn.hydrationLevel ?? '—'}
              </div>
              {daySummary.checkIn.caffeineIntake && <div>Caffeine: {daySummary.checkIn.caffeineIntake}</div>}
              {daySummary.checkIn.remarks && <p>{daySummary.checkIn.remarks}</p>}
            </div>
          ) : (
            <p className="text-xs text-muted">No daily check-in recorded (optional).</p>
          )}
        </div>
      </div>
    </div>
  );
};
