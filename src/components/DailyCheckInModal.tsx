import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { DailyCheckIn } from '../types/models';
import { formatDate, todayDateString } from '../utils/dateTime';
import { attackOverlapsDate } from '../utils/calculations';

export const DailyCheckInModal: React.FC = () => {
  const { checkInModalDate, closeCheckInModal, checkIns, attacks, upsertCheckIn, settings, showToast } = useApp();
  const dateStr = checkInModalDate || todayDateString();
  const existing = checkIns.find((c) => c.date === dateStr);
  const hasAttackOnDate = attacks.some((a) => attackOverlapsDate(a, dateStr));

  const [sleepHours, setSleepHours] = useState('');
  const [sleepQuality, setSleepQuality] = useState<DailyCheckIn['sleepQuality']>(null);
  const [stressLevel, setStressLevel] = useState<DailyCheckIn['stressLevel']>(null);
  const [hydrationLevel, setHydrationLevel] = useState<DailyCheckIn['hydrationLevel']>(null);
  const [caffeineIntake, setCaffeineIntake] = useState('');
  const [preventiveMedTaken, setPreventiveMedTaken] = useState<boolean | null>(null);
  const [confirmedFree, setConfirmedFree] = useState(false);
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    if (!checkInModalDate) return;
    setSleepHours(existing?.sleepHours !== null && existing?.sleepHours !== undefined ? String(existing.sleepHours) : '');
    setSleepQuality(existing?.sleepQuality ?? null);
    setStressLevel(existing?.stressLevel ?? null);
    setHydrationLevel(existing?.hydrationLevel ?? null);
    setCaffeineIntake(existing?.caffeineIntake ?? '');
    setPreventiveMedTaken(existing?.preventiveMedTaken ?? null);
    setConfirmedFree(hasAttackOnDate ? false : Boolean(existing?.confirmedMigraineFree));
    setRemarks(existing?.remarks ?? '');
  }, [checkInModalDate, existing, hasAttackOnDate]);

  if (!checkInModalDate) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const entry: DailyCheckIn = {
      date: dateStr,
      sleepHours: sleepHours.trim() === '' ? null : Number(sleepHours),
      sleepQuality,
      stressLevel,
      hydrationLevel,
      caffeineIntake: caffeineIntake.trim(),
      preventiveMedTaken,
      migraineOccurred: hasAttackOnDate ? true : confirmedFree ? false : null,
      confirmedMigraineFree: hasAttackOnDate ? false : confirmedFree,
      remarks: remarks.trim(),
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    await upsertCheckIn(entry);
    showToast(`Daily check-in saved for ${formatDate(dateStr, settings.dateFormat)}.`, 'success');
    closeCheckInModal();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Daily Health Check-In">
      <div className="modal-dialog modal-sm">
        <div className="modal-header">
          <div>
            <h2>Daily Health Check-In</h2>
            <p className="text-xs text-muted">{formatDate(dateStr, settings.dateFormat)} (Optional)</p>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={closeCheckInModal} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="modal-body stack">
            {hasAttackOnDate ? (
              <div className="alert alert-warning text-sm">
                One or more migraine attacks are already recorded on this date, so it cannot be marked migraine-free.
              </div>
            ) : (
              <label className="checkbox-row" style={{ background: 'var(--sev-free-bg)', padding: '0.6rem 0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--sev-free-border)' }}>
                <input
                  type="checkbox"
                  checked={confirmedFree}
                  onChange={(e) => setConfirmedFree(e.target.checked)}
                />
                <span className="fw-600" style={{ color: 'var(--sev-free-text)' }}>
                  Confirm this day was migraine-free
                </span>
              </label>
            )}

            <div className="grid-2">
              <div className="form-field">
                <label className="form-label" htmlFor="ci-sleep-hours">Hours of sleep</label>
                <input
                  id="ci-sleep-hours"
                  type="number"
                  step="0.5"
                  min="0"
                  max="24"
                  className="input"
                  placeholder="e.g. 7.5"
                  value={sleepHours}
                  onChange={(e) => setSleepHours(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="ci-sleep-quality">Sleep quality</label>
                <select
                  id="ci-sleep-quality"
                  className="select"
                  value={sleepQuality ?? ''}
                  onChange={(e) => setSleepQuality((e.target.value || null) as DailyCheckIn['sleepQuality'])}
                >
                  <option value="">Not recorded</option>
                  <option value="poor">Poor</option>
                  <option value="fair">Fair</option>
                  <option value="good">Good</option>
                  <option value="excellent">Excellent</option>
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div className="form-field">
                <label className="form-label" htmlFor="ci-stress">Stress level</label>
                <select
                  id="ci-stress"
                  className="select"
                  value={stressLevel ?? ''}
                  onChange={(e) => setStressLevel((e.target.value || null) as DailyCheckIn['stressLevel'])}
                >
                  <option value="">Not recorded</option>
                  <option value="low">Low</option>
                  <option value="moderate">Moderate</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="ci-hydration">Hydration</label>
                <select
                  id="ci-hydration"
                  className="select"
                  value={hydrationLevel ?? ''}
                  onChange={(e) => setHydrationLevel((e.target.value || null) as DailyCheckIn['hydrationLevel'])}
                >
                  <option value="">Not recorded</option>
                  <option value="low">Low</option>
                  <option value="adequate">Adequate</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="ci-caffeine">Caffeine intake</label>
              <input
                id="ci-caffeine"
                type="text"
                className="input"
                placeholder="e.g. 1 cup coffee, none"
                value={caffeineIntake}
                onChange={(e) => setCaffeineIntake(e.target.value)}
              />
            </div>

            <div className="form-field">
              <span className="form-label">Preventive medication taken?</span>
              <div className="row">
                {[
                  { label: 'Yes', val: true },
                  { label: 'No', val: false },
                  { label: 'Skip', val: null },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    className={`chip ${preventiveMedTaken === opt.val ? 'selected' : ''}`}
                    onClick={() => setPreventiveMedTaken(opt.val)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="ci-remarks">General health remarks</label>
              <textarea
                id="ci-remarks"
                className="textarea"
                placeholder="Optional notes about energy, weather, routines…"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                style={{ minHeight: 80 }}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={closeCheckInModal}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Check-In
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
