import React, { useState } from 'react';
import { Check, Edit3, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { RELIEF_LABELS } from '../constants/defaults';
import { formatDate, formatDuration, formatTime } from '../utils/dateTime';
import { severityLabel, severitySymbol } from '../utils/calculations';

export const AttackDetailModal: React.FC = () => {
  const { viewingAttack, setViewingAttack, openLogAttack, removeAttack, endOngoingAttack, settings } = useApp();
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!viewingAttack) return null;
  const a = viewingAttack;

  const badgeClass =
    a.severity === 'severe'
      ? 'badge-severe'
      : a.severity === 'moderate'
      ? 'badge-moderate'
      : a.severity === 'manageable'
      ? 'badge-manageable'
      : 'badge-neutral';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`Attack details ${a.code}`}>
      <div className="modal-dialog modal-lg">
        <div className="modal-header">
          <div className="stack-sm" style={{ gap: '0.2rem' }}>
            <div className="row" style={{ gap: '0.5rem' }}>
              <h2>{a.code}</h2>
              <span className={`badge ${badgeClass}`}>
                [{severitySymbol(a.severity)}] {severityLabel(a.severity)}
              </span>
              {a.prostrating.isProstrating === 'yes' && (
                <span className="badge badge-prostrating">
                  {a.prostrating.isCompletelyProstrating === 'yes' ? 'Completely Prostrating' : 'Prostrating'}
                </span>
              )}
              {a.isOngoing && <span className="badge badge-teal">Ongoing</span>}
              {a.isEstimated && <span className="badge badge-neutral">Estimated</span>}
            </div>
            <p className="text-sm text-muted">
              {formatDate(a.startDate, settings.dateFormat)} at {formatTime(a.startTime, settings.timeFormat)}
              {a.endDate
                ? ` — ${formatDate(a.endDate, settings.dateFormat)} at ${formatTime(a.endTime, settings.timeFormat)}`
                : a.isOngoing
                ? ' — Ongoing'
                : ''}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={() => setViewingAttack(null)} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body stack">
          <div className="grid-kpi">
            <div className="kpi-card">
              <div className="kpi-label">Duration</div>
              <div className="kpi-value" style={{ fontSize: '1.2rem' }}>
                {a.isOngoing ? 'Ongoing' : formatDuration(a.durationMinutes)}
              </div>
              {a.durationIsManual && <div className="kpi-meta">Manual entry</div>}
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Pain Onset</div>
              <div className="kpi-value" style={{ fontSize: '1.2rem' }}>
                {a.painOnset !== null ? `${a.painOnset}/10` : '—'}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Peak Pain</div>
              <div className="kpi-value" style={{ fontSize: '1.2rem' }}>
                {a.painPeak !== null ? `${a.painPeak}/10` : '—'}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">After Treatment</div>
              <div className="kpi-value" style={{ fontSize: '1.2rem' }}>
                {a.painAfterTreatment !== null ? `${a.painAfterTreatment}/10` : '—'}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Relief Outcome</div>
              <div className="kpi-value" style={{ fontSize: '1rem' }}>
                {a.reliefOutcome ? RELIEF_LABELS[a.reliefOutcome] : 'Not recorded'}
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card card-compact stack-sm">
              <h3>Symptoms</h3>
              {a.symptoms.length > 0 ? (
                <div className="chip-group">
                  {a.symptoms.map((s) => (
                    <span key={s} className="badge badge-neutral">
                      {s}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-muted text-sm">None recorded</span>
              )}
              {a.symptomsRemarks && <p className="text-sm text-secondary">{a.symptomsRemarks}</p>}
            </div>

            <div className="card card-compact stack-sm">
              <h3>Possible / Suspected Triggers</h3>
              {a.possibleTriggers.length > 0 ? (
                <div className="chip-group">
                  {a.possibleTriggers.map((t) => (
                    <span key={t} className="badge badge-neutral">
                      {t}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-muted text-sm">None recorded</span>
              )}
              <p className="text-xs text-muted">Note: Suspected or possible triggers, not confirmed medical causes.</p>
            </div>
          </div>

          <div className="card card-compact stack-sm">
            <h3>Medications Taken</h3>
            {a.medications.length > 0 ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Medication</th>
                      <th>Category</th>
                      <th>Dosage</th>
                      <th>Time Taken</th>
                      <th>Pain Before → After</th>
                      <th>Time to Relief</th>
                      <th>Side Effects</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.medications.map((m) => (
                      <tr key={m.id}>
                        <td className="fw-600">{m.name}</td>
                        <td>{m.category === 'preventive' ? 'Preventive' : 'Rescue'}</td>
                        <td>
                          {m.dosage ? `${m.dosage} ${m.unit}` : '—'}
                        </td>
                        <td>
                          {formatDate(m.dateTaken, settings.dateFormat)} {formatTime(m.timeTaken, settings.timeFormat)}
                        </td>
                        <td>
                          {m.painBefore ?? '—'} → {m.painAfter ?? '—'}
                        </td>
                        <td>{formatDuration(m.timeUntilReliefMinutes)}</td>
                        <td>{m.sideEffects || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <span className="text-muted text-sm">No medications recorded.</span>
            )}
            {a.reliefMethods.length > 0 && (
              <div className="text-sm">
                <strong>Relief methods:</strong> {a.reliefMethods.join(', ')}
              </div>
            )}
            {a.reliefRemarks && <p className="text-sm text-secondary">{a.reliefRemarks}</p>}
          </div>

          <div className="grid-2">
            <div className="card card-compact stack-sm">
              <h3>Functional Impairment</h3>
              {a.functionalImpairment.impacts.length > 0 ? (
                <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.88rem' }}>
                  {a.functionalImpairment.impacts.map((imp) => (
                    <li key={imp}>{imp}</li>
                  ))}
                </ul>
              ) : (
                <span className="text-muted text-sm">None recorded</span>
              )}
              <div className="text-sm text-secondary stack-sm" style={{ gap: '0.2rem' }}>
                {a.functionalImpairment.workHoursMissed !== null && (
                  <div>
                    <strong>Work hours missed:</strong> {a.functionalImpairment.workHoursMissed}h
                  </div>
                )}
                {a.functionalImpairment.schoolHoursMissed !== null && (
                  <div>
                    <strong>School hours missed:</strong> {a.functionalImpairment.schoolHoursMissed}h
                  </div>
                )}
                {a.functionalImpairment.activitiesCanceled && (
                  <div>
                    <strong>Activities canceled:</strong> {a.functionalImpairment.activitiesCanceled}
                  </div>
                )}
                {a.functionalImpairment.assistanceReceived && (
                  <div>
                    <strong>Assistance received:</strong> {a.functionalImpairment.assistanceReceived}
                  </div>
                )}
                {a.functionalImpairment.supervisorNotified && <div>Supervisor notified: Yes</div>}
                {a.functionalImpairment.urgentCareOrEdVisit && (
                  <div>Urgent care / ED visit: Yes {a.functionalImpairment.urgentCareNotes ? `(${a.functionalImpairment.urgentCareNotes})` : ''}</div>
                )}
                {a.functionalImpairment.remarks && <p>{a.functionalImpairment.remarks}</p>}
              </div>
            </div>

            <div className="card card-compact stack-sm">
              <h3>Prostrating Documentation &amp; Recovery</h3>
              <div className="text-sm stack-sm" style={{ gap: '0.25rem' }}>
                <div>
                  <strong>Prostrating:</strong>{' '}
                  {a.prostrating.isProstrating ? a.prostrating.isProstrating.toUpperCase() : 'Not recorded'}
                </div>
                <div>
                  <strong>Completely prostrating:</strong>{' '}
                  {a.prostrating.isCompletelyProstrating ? a.prostrating.isCompletelyProstrating.toUpperCase() : 'Not recorded'}
                </div>
                <div>
                  <strong>Required stopping activities:</strong> {a.prostrating.requiredStoppingActivities ? 'Yes' : 'No'}
                </div>
                <div>
                  <strong>Required lying down:</strong> {a.prostrating.requiredLyingDown ? 'Yes' : 'No'}
                </div>
                <div>
                  <strong>Ordinary activities impossible:</strong> {a.prostrating.ordinaryActivitiesImpossible ? 'Yes' : 'No'}
                </div>
                {a.prostrating.incapacitationDurationMinutes !== null && (
                  <div>
                    <strong>Incapacitation duration:</strong> {formatDuration(a.prostrating.incapacitationDurationMinutes)}
                  </div>
                )}
                {a.prostrating.remarks && <p className="text-secondary">{a.prostrating.remarks}</p>}
              </div>
              <hr className="divider" />
              <div className="text-sm stack-sm" style={{ gap: '0.2rem' }}>
                <div>
                  <strong>Post-migraine recovery:</strong>{' '}
                  {a.recovery.symptoms.length > 0 ? a.recovery.symptoms.join(', ') : 'None recorded'}
                </div>
                {a.recovery.recoveryDurationMinutes !== null && (
                  <div>
                    <strong>Recovery duration:</strong> {formatDuration(a.recovery.recoveryDurationMinutes)}
                  </div>
                )}
                {a.recovery.resumedNormalDate && (
                  <div>
                    <strong>Resumed normal activities:</strong> {formatDate(a.recovery.resumedNormalDate, settings.dateFormat)}{' '}
                    {a.recovery.resumedNormalTime ? formatTime(a.recovery.resumedNormalTime, settings.timeFormat) : ''}
                  </div>
                )}
                {a.recovery.remarks && <p className="text-secondary">{a.recovery.remarks}</p>}
              </div>
            </div>
          </div>

          <div className="card card-compact stack-sm">
            <h3>Personal Diary &amp; Remarks</h3>
            <p style={{ whiteSpace: 'pre-wrap', fontSize: '0.92rem' }}>
              {a.remarks || <span className="text-muted">No personal remarks recorded.</span>}
            </p>
          </div>

          {confirmDelete && (
            <div className="alert alert-danger row-between">
              <span>Permanently delete attack {a.code}? This cannot be undone.</span>
              <div className="row" style={{ gap: '0.45rem' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={async () => {
                    await removeAttack(a.id);
                    setConfirmDelete(false);
                  }}
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <div className="row" style={{ gap: '0.5rem' }}>
            <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={15} /> Delete
            </button>
            {a.isOngoing && (
              <button
                type="button"
                className="btn btn-navy btn-sm"
                onClick={async () => {
                  const ended = await endOngoingAttack(a.id);
                  if (ended) setViewingAttack(ended);
                }}
              >
                <Check size={15} /> End Ongoing Attack
              </button>
            )}
          </div>
          <div className="row" style={{ gap: '0.5rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setViewingAttack(null)}>
              Close
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setViewingAttack(null);
                openLogAttack({ mode: 'full', editingAttack: a });
              }}
            >
              <Edit3 size={16} /> Edit Attack
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
