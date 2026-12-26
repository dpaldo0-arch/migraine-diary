import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Save, Trash2, X, Zap } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type {
  MedicationEntry,
  MigraineAttack,
  ReliefOutcome,
  SeverityLevel,
  TriState,
} from '../types/models';
import {
  DEFAULT_POSSIBLE_TRIGGERS,
  DEFAULT_SYMPTOMS,
  FUNCTIONAL_IMPACTS,
  MEDICATION_UNITS,
  PAIN_DESCRIPTIONS,
  RECOVERY_SYMPTOMS,
  RELIEF_LABELS,
  RELIEF_METHODS,
} from '../constants/defaults';
import {
  calculateMinutesBetween,
  formatDuration,
  nowTimeString,
  parseLocalDateTime,
  todayDateString,
} from '../utils/dateTime';
import { classifySeverity, severityLabel } from '../utils/calculations';
import { generateAttackCode, generateId } from '../utils/id';

interface FormState {
  id: string;
  code: string;
  clientRequestId: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  manualDurationMinutes: string;
  durationIsManual: boolean;
  isOngoing: boolean;
  isEstimated: boolean;
  location: string;
  painOnset: number | null;
  painPeak: number | null;
  painAfterTreatment: number | null;
  severityOverride: SeverityLevel | null;
  symptoms: string[];
  symptomsRemarks: string;
  possibleTriggers: string[];
  medications: MedicationEntry[];
  reliefOutcome: ReliefOutcome | null;
  reliefMethods: string[];
  reliefRemarks: string;
  impacts: string[];
  workHoursMissed: string;
  schoolHoursMissed: string;
  activitiesCanceled: string;
  assistanceReceived: string;
  supervisorNotified: boolean;
  medicalAppointmentsMissed: string;
  urgentCareOrEdVisit: boolean;
  urgentCareNotes: string;
  functionalRemarks: string;
  isProstrating: TriState | null;
  isCompletelyProstrating: TriState | null;
  requiredStoppingActivities: boolean;
  requiredLyingDown: boolean;
  ordinaryActivitiesImpossible: boolean;
  incapacitationDurationMinutes: string;
  prostratingRemarks: string;
  remarks: string;
  recoverySymptoms: string[];
  recoveryDurationMinutes: string;
  resumedNormalDate: string;
  resumedNormalTime: string;
  recoveryRemarks: string;
  createdAt: string;
}

function createCleanFormState(
  existingCodes: string[],
  presetDate?: string,
): FormState {
  const startDate = presetDate || todayDateString();
  const startTime = nowTimeString();
  return {
    id: generateId(),
    code: generateAttackCode(startDate, existingCodes),
    clientRequestId: generateId(),
    startDate,
    startTime,
    endDate: '',
    endTime: '',
    manualDurationMinutes: '',
    durationIsManual: false,
    isOngoing: false,
    isEstimated: false,
    location: '',
    painOnset: null,
    painPeak: null,
    painAfterTreatment: null,
    severityOverride: null,
    symptoms: [],
    symptomsRemarks: '',
    possibleTriggers: [],
    medications: [],
    reliefOutcome: null,
    reliefMethods: [],
    reliefRemarks: '',
    impacts: [],
    workHoursMissed: '',
    schoolHoursMissed: '',
    activitiesCanceled: '',
    assistanceReceived: '',
    supervisorNotified: false,
    medicalAppointmentsMissed: '',
    urgentCareOrEdVisit: false,
    urgentCareNotes: '',
    functionalRemarks: '',
    isProstrating: null,
    isCompletelyProstrating: null,
    requiredStoppingActivities: false,
    requiredLyingDown: false,
    ordinaryActivitiesImpossible: false,
    incapacitationDurationMinutes: '',
    prostratingRemarks: '',
    remarks: '',
    recoverySymptoms: [],
    recoveryDurationMinutes: '',
    resumedNormalDate: '',
    resumedNormalTime: '',
    recoveryRemarks: '',
    createdAt: new Date().toISOString(),
  };
}

function formStateFromAttack(a: MigraineAttack): FormState {
  return {
    id: a.id,
    code: a.code,
    clientRequestId: a.clientRequestId || generateId(),
    startDate: a.startDate,
    startTime: a.startTime,
    endDate: a.endDate,
    endTime: a.endTime,
    manualDurationMinutes: a.durationIsManual && a.durationMinutes !== null ? String(a.durationMinutes) : '',
    durationIsManual: a.durationIsManual,
    isOngoing: a.isOngoing,
    isEstimated: a.isEstimated,
    location: a.location,
    painOnset: a.painOnset,
    painPeak: a.painPeak,
    painAfterTreatment: a.painAfterTreatment,
    severityOverride: a.severityOverride,
    symptoms: [...a.symptoms],
    symptomsRemarks: a.symptomsRemarks,
    possibleTriggers: [...a.possibleTriggers],
    medications: a.medications.map((m) => ({ ...m })),
    reliefOutcome: a.reliefOutcome,
    reliefMethods: [...a.reliefMethods],
    reliefRemarks: a.reliefRemarks,
    impacts: [...a.functionalImpairment.impacts],
    workHoursMissed:
      a.functionalImpairment.workHoursMissed !== null ? String(a.functionalImpairment.workHoursMissed) : '',
    schoolHoursMissed:
      a.functionalImpairment.schoolHoursMissed !== null ? String(a.functionalImpairment.schoolHoursMissed) : '',
    activitiesCanceled: a.functionalImpairment.activitiesCanceled,
    assistanceReceived: a.functionalImpairment.assistanceReceived,
    supervisorNotified: a.functionalImpairment.supervisorNotified,
    medicalAppointmentsMissed: a.functionalImpairment.medicalAppointmentsMissed,
    urgentCareOrEdVisit: a.functionalImpairment.urgentCareOrEdVisit,
    urgentCareNotes: a.functionalImpairment.urgentCareNotes,
    functionalRemarks: a.functionalImpairment.remarks,
    isProstrating: a.prostrating.isProstrating,
    isCompletelyProstrating: a.prostrating.isCompletelyProstrating,
    requiredStoppingActivities: a.prostrating.requiredStoppingActivities,
    requiredLyingDown: a.prostrating.requiredLyingDown,
    ordinaryActivitiesImpossible: a.prostrating.ordinaryActivitiesImpossible,
    incapacitationDurationMinutes:
      a.prostrating.incapacitationDurationMinutes !== null ? String(a.prostrating.incapacitationDurationMinutes) : '',
    prostratingRemarks: a.prostrating.remarks,
    remarks: a.remarks,
    recoverySymptoms: [...a.recovery.symptoms],
    recoveryDurationMinutes: a.recovery.recoveryDurationMinutes !== null ? String(a.recovery.recoveryDurationMinutes) : '',
    resumedNormalDate: a.recovery.resumedNormalDate,
    resumedNormalTime: a.recovery.resumedNormalTime,
    recoveryRemarks: a.recovery.remarks,
    createdAt: a.createdAt,
  };
}

const PainScalePicker: React.FC<{
  value: number | null;
  onChange: (val: number | null) => void;
  thresholds: { manageableMax: number; moderateMax: number };
  label: string;
}> = ({ value, onChange, thresholds, label }) => {
  return (
    <div className="form-field">
      <div className="row-between">
        <span className="form-label">{label}</span>
        <span className="text-xs text-muted">
          {value !== null ? `${value}/10 — ${PAIN_DESCRIPTIONS[value]}` : 'Optional (not rated)'}
        </span>
      </div>
      <div className="pain-scale-grid" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
          const isSelected = value === num;
          const cls = isSelected
            ? num <= thresholds.manageableMax
              ? 'selected-manageable'
              : num <= thresholds.moderateMax
              ? 'selected-moderate'
              : 'selected-severe'
            : '';
          return (
            <button
              key={num}
              type="button"
              className={`pain-btn ${cls}`}
              aria-pressed={isSelected}
              title={`${num}: ${PAIN_DESCRIPTIONS[num]}`}
              onClick={() => onChange(isSelected ? null : num)}
            >
              <span>{num}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const AttackFormModal: React.FC = () => {
  const {
    attackModal,
    closeLogAttack,
    attacks,
    medications: medPresets,
    settings,
    updateSettings,
    addOrUpdateAttack,
    draft,
    saveAttackDraft,
    clearAttackDraft,
    showToast,
    ongoingAttacks,
  } = useApp();

  const [entryMode, setEntryMode] = useState<'quick' | 'full'>('full');
  const [form, setForm] = useState<FormState>(() => createCleanFormState([]));
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    details: true,
    symptoms: false,
    triggers: false,
    medications: false,
    relief: false,
    functional: false,
    prostrating: false,
    remarks: true,
    recovery: false,
  });
  const [customSymptomInput, setCustomSymptomInput] = useState('');
  const [customTriggerInput, setCustomTriggerInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [overlapWarning, setOverlapWarning] = useState<'save' | 'addAnother' | 'ongoing' | null>(null);
  const saveLockRef = useRef(false);
  const draftTimerRef = useRef<number | null>(null);

  const isEditing = Boolean(attackModal.editingAttack);

  useEffect(() => {
    if (!attackModal.isOpen) return;
    setEntryMode(attackModal.mode);
    setErrorMsg('');
    setOverlapWarning(null);
    saveLockRef.current = false;

    if (attackModal.editingAttack) {
      setForm(formStateFromAttack(attackModal.editingAttack));
      setOpenSections({
        details: true,
        symptoms: true,
        triggers: true,
        medications: true,
        relief: true,
        functional: true,
        prostrating: true,
        remarks: true,
        recovery: true,
      });
    } else {
      const clean = createCleanFormState(
        attacks.map((a) => a.code),
        attackModal.presetDate,
      );
      setForm(clean);
      setOpenSections({
        details: true,
        symptoms: false,
        triggers: false,
        medications: false,
        relief: false,
        functional: false,
        prostrating: false,
        remarks: true,
        recovery: false,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attackModal.isOpen, attackModal.editingAttack?.id, attackModal.presetDate, attackModal.mode]);

  // Auto-save draft when typing remarks on new entries
  useEffect(() => {
    if (!attackModal.isOpen || isEditing) return;
    if (!form.remarks && form.symptoms.length === 0 && form.possibleTriggers.length === 0 && form.painPeak === null) {
      return;
    }
    if (draftTimerRef.current) window.clearTimeout(draftTimerRef.current);
    draftTimerRef.current = window.setTimeout(() => {
      void saveAttackDraft({
        startDate: form.startDate,
        startTime: form.startTime,
        endDate: form.endDate,
        endTime: form.endTime,
        painOnset: form.painOnset,
        painPeak: form.painPeak,
        painAfterTreatment: form.painAfterTreatment,
        symptoms: form.symptoms,
        possibleTriggers: form.possibleTriggers,
        medications: form.medications,
        reliefOutcome: form.reliefOutcome,
        remarks: form.remarks,
      });
    }, 800);
    return () => {
      if (draftTimerRef.current) window.clearTimeout(draftTimerRef.current);
    };
  }, [attackModal.isOpen, isEditing, form.remarks, form.symptoms, form.possibleTriggers, form.painPeak, form.startDate, form.startTime, form.endDate, form.endTime, form.painOnset, form.painAfterTreatment, form.medications, form.reliefOutcome, saveAttackDraft]);

  const allSymptomOptions = useMemo(
    () => Array.from(new Set([...DEFAULT_SYMPTOMS, ...settings.customSymptoms])),
    [settings.customSymptoms],
  );
  const allTriggerOptions = useMemo(
    () => Array.from(new Set([...DEFAULT_POSSIBLE_TRIGGERS, ...settings.customTriggers])),
    [settings.customTriggers],
  );

  const computedDurationMinutes = useMemo(() => {
    if (form.durationIsManual) {
      const n = Number(form.manualDurationMinutes);
      return form.manualDurationMinutes.trim() !== '' && !Number.isNaN(n) && n >= 0 ? n : null;
    }
    if (form.isOngoing || !form.endDate || !form.endTime) return null;
    const startTs = parseLocalDateTime(form.startDate, form.startTime);
    const endTs = parseLocalDateTime(form.endDate, form.endTime);
    return calculateMinutesBetween(startTs, endTs);
  }, [form.durationIsManual, form.manualDurationMinutes, form.isOngoing, form.startDate, form.startTime, form.endDate, form.endTime]);

  const previewSeverity = useMemo(
    () => classifySeverity(form.painPeak ?? form.painOnset, settings.severityThresholds, form.severityOverride),
    [form.painPeak, form.painOnset, settings.severityThresholds, form.severityOverride],
  );

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleArrayItem = useCallback((field: 'symptoms' | 'possibleTriggers' | 'reliefMethods' | 'impacts' | 'recoverySymptoms', value: string) => {
    setForm((prev) => {
      const list = prev[field];
      const next = list.includes(value) ? list.filter((i) => i !== value) : [...list, value];
      return { ...prev, [field]: next };
    });
  }, []);

  const handleAddCustomSymptom = async () => {
    const trimmed = customSymptomInput.trim();
    if (!trimmed) return;
    if (!allSymptomOptions.includes(trimmed)) {
      await updateSettings({ ...settings, customSymptoms: [...settings.customSymptoms, trimmed] });
    }
    if (!form.symptoms.includes(trimmed)) {
      setForm((prev) => ({ ...prev, symptoms: [...prev.symptoms, trimmed] }));
    }
    setCustomSymptomInput('');
  };

  const handleAddCustomTrigger = async () => {
    const trimmed = customTriggerInput.trim();
    if (!trimmed) return;
    if (!allTriggerOptions.includes(trimmed)) {
      await updateSettings({ ...settings, customTriggers: [...settings.customTriggers, trimmed] });
    }
    if (!form.possibleTriggers.includes(trimmed)) {
      setForm((prev) => ({ ...prev, possibleTriggers: [...prev.possibleTriggers, trimmed] }));
    }
    setCustomTriggerInput('');
  };

  const addMedicationEntry = (presetId?: string) => {
    const preset = medPresets.find((m) => m.id === presetId);
    const entry: MedicationEntry = {
      id: generateId(),
      presetId: preset?.id,
      name: preset?.name || '',
      category: preset?.category || 'rescue',
      dosage: preset?.defaultDosage || '',
      unit: preset?.defaultUnit || 'mg',
      dateTaken: form.startDate || todayDateString(),
      timeTaken: nowTimeString(),
      painBefore: form.painPeak ?? form.painOnset,
      painAfter: null,
      timeUntilReliefMinutes: null,
      durationOfReliefMinutes: null,
      sideEffects: '',
      remarks: '',
    };
    setForm((prev) => ({ ...prev, medications: [...prev.medications, entry] }));
    setOpenSections((prev) => ({ ...prev, medications: true }));
  };

  const updateMedicationEntry = (id: string, patch: Partial<MedicationEntry>) => {
    setForm((prev) => ({
      ...prev,
      medications: prev.medications.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  };

  const removeMedicationEntry = (id: string) => {
    setForm((prev) => ({
      ...prev,
      medications: prev.medications.filter((m) => m.id !== id),
    }));
  };

  const loadDraftIntoForm = () => {
    if (!draft?.data) return;
    const d = draft.data;
    setForm((prev) => ({
      ...prev,
      startDate: d.startDate || prev.startDate,
      startTime: d.startTime || prev.startTime,
      endDate: d.endDate || '',
      endTime: d.endTime || '',
      painOnset: d.painOnset ?? null,
      painPeak: d.painPeak ?? null,
      painAfterTreatment: d.painAfterTreatment ?? null,
      symptoms: d.symptoms ? [...d.symptoms] : [],
      possibleTriggers: d.possibleTriggers ? [...d.possibleTriggers] : [],
      medications: d.medications ? [...d.medications] : [],
      reliefOutcome: d.reliefOutcome ?? null,
      remarks: d.remarks || '',
    }));
    showToast('Draft restored.', 'info');
  };

  const buildAttackObject = (forceOngoing: boolean): MigraineAttack | string => {
    if (!form.startDate) return 'Start date is required.';
    const startTs = parseLocalDateTime(form.startDate, form.startTime || '00:00');
    if (Number.isNaN(startTs)) return 'Start date/time is invalid.';

    const isOngoing = forceOngoing ? true : form.isOngoing;
    let endTimestamp: number | null = null;
    if (!isOngoing && form.endDate && form.endTime) {
      endTimestamp = parseLocalDateTime(form.endDate, form.endTime);
      if (endTimestamp < startTs) {
        return 'End date/time cannot be earlier than start date/time.';
      }
    }

    const durationMinutes = form.durationIsManual
      ? form.manualDurationMinutes.trim() === ''
        ? null
        : Number(form.manualDurationMinutes)
      : isOngoing
      ? null
      : calculateMinutesBetween(startTs, endTimestamp);

    const isIncomplete =
      isOngoing ||
      (!form.endDate && durationMinutes === null) ||
      (form.painPeak === null && form.painOnset === null);

    const nowIso = new Date().toISOString();
    return {
      id: form.id,
      code: form.code,
      startDate: form.startDate,
      startTime: form.startTime || '00:00',
      endDate: isOngoing ? '' : form.endDate,
      endTime: isOngoing ? '' : form.endTime,
      startTimestamp: startTs,
      endTimestamp: isOngoing ? null : endTimestamp,
      durationMinutes,
      durationIsManual: form.durationIsManual,
      isOngoing,
      isEstimated: form.isEstimated,
      timeZone: settings.timeZone,
      location: form.location.trim(),
      painOnset: form.painOnset,
      painPeak: form.painPeak,
      painAfterTreatment: form.painAfterTreatment,
      severityOverride: form.severityOverride,
      severity: classifySeverity(form.painPeak ?? form.painOnset, settings.severityThresholds, form.severityOverride),
      symptoms: form.symptoms,
      symptomsRemarks: form.symptomsRemarks.trim(),
      possibleTriggers: form.possibleTriggers,
      medications: form.medications.filter((m) => m.name.trim() !== ''),
      reliefOutcome: form.reliefOutcome,
      reliefMethods: form.reliefMethods,
      reliefRemarks: form.reliefRemarks.trim(),
      functionalImpairment: {
        impacts: form.impacts,
        workHoursMissed: form.workHoursMissed.trim() === '' ? null : Math.max(0, Number(form.workHoursMissed)),
        schoolHoursMissed: form.schoolHoursMissed.trim() === '' ? null : Math.max(0, Number(form.schoolHoursMissed)),
        activitiesCanceled: form.activitiesCanceled.trim(),
        assistanceReceived: form.assistanceReceived.trim(),
        supervisorNotified: form.supervisorNotified,
        medicalAppointmentsMissed: form.medicalAppointmentsMissed.trim(),
        urgentCareOrEdVisit: form.urgentCareOrEdVisit,
        urgentCareNotes: form.urgentCareNotes.trim(),
        remarks: form.functionalRemarks.trim(),
      },
      prostrating: {
        isProstrating: form.isProstrating,
        isCompletelyProstrating: form.isCompletelyProstrating,
        requiredStoppingActivities: form.requiredStoppingActivities,
        requiredLyingDown: form.requiredLyingDown,
        ordinaryActivitiesImpossible: form.ordinaryActivitiesImpossible,
        incapacitationDurationMinutes:
          form.incapacitationDurationMinutes.trim() === ''
            ? null
            : Math.max(0, Number(form.incapacitationDurationMinutes)),
        remarks: form.prostratingRemarks.trim(),
      },
      remarks: form.remarks,
      recovery: {
        symptoms: form.recoverySymptoms,
        recoveryDurationMinutes:
          form.recoveryDurationMinutes.trim() === '' ? null : Math.max(0, Number(form.recoveryDurationMinutes)),
        resumedNormalDate: form.resumedNormalDate,
        resumedNormalTime: form.resumedNormalTime,
        remarks: form.recoveryRemarks.trim(),
      },
      isIncomplete,
      createdAt: form.createdAt,
      updatedAt: nowIso,
      clientRequestId: form.clientRequestId,
    };
  };

  const executeSave = async (action: 'save' | 'addAnother' | 'ongoing', bypassOverlapCheck = false) => {
    if (saveLockRef.current) return;
    setErrorMsg('');

    const forceOngoing = action === 'ongoing';
    const result = buildAttackObject(forceOngoing);
    if (typeof result === 'string') {
      setErrorMsg(result);
      return;
    }

    // Warn before accidentally creating overlapping ongoing attacks
    if (
      result.isOngoing &&
      !bypassOverlapCheck &&
      ongoingAttacks.some((o) => o.id !== result.id)
    ) {
      setOverlapWarning(action);
      return;
    }

    saveLockRef.current = true;
    setSaving(true);
    setOverlapWarning(null);
    try {
      const { saved, duplicatePrevented } = await addOrUpdateAttack(result);
      if (!isEditing) {
        await clearAttackDraft();
      }
      if (duplicatePrevented) {
        showToast(`Duplicate save prevented. Existing record ${saved.code} retained.`, 'info');
      } else {
        showToast(
          isEditing
            ? `Updated attack ${saved.code}.`
            : saved.isOngoing
            ? `Saved ongoing attack ${saved.code}.`
            : `Saved attack ${saved.code}.`,
          'success',
        );
      }

      if (action === 'addAnother') {
        const allCodes = [...attacks.map((a) => a.code), saved.code];
        const fresh = createCleanFormState(allCodes);
        setForm(fresh);
        saveLockRef.current = false;
      } else {
        closeLogAttack();
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Failed to save attack to local database.');
      saveLockRef.current = false;
    } finally {
      setSaving(false);
    }
  };

  const handleManualDraftSave = async () => {
    await saveAttackDraft({
      startDate: form.startDate,
      startTime: form.startTime,
      endDate: form.endDate,
      endTime: form.endTime,
      painOnset: form.painOnset,
      painPeak: form.painPeak,
      painAfterTreatment: form.painAfterTreatment,
      symptoms: form.symptoms,
      possibleTriggers: form.possibleTriggers,
      medications: form.medications,
      reliefOutcome: form.reliefOutcome,
      remarks: form.remarks,
    });
    showToast('Draft saved locally.', 'success');
  };

  if (!attackModal.isOpen) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={isEditing ? 'Edit Migraine Attack' : 'Log Migraine Attack'}>
      <div className="modal-dialog modal-lg">
        <div className="modal-header">
          <div className="row" style={{ gap: '0.75rem' }}>
            <div>
              <h2>{isEditing ? `Edit Attack (${form.code})` : 'Log Migraine Attack'}</h2>
              <p className="text-xs text-muted">
                ID: <span className="text-mono">{form.code}</span> • Saved locally &amp; privately
              </p>
            </div>
            {!isEditing && (
              <div className="segment-group" role="tablist" aria-label="Entry mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={entryMode === 'quick'}
                  className={`segment-btn ${entryMode === 'quick' ? 'active' : ''}`}
                  onClick={() => setEntryMode('quick')}
                >
                  <Zap size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Quick Log
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={entryMode === 'full'}
                  className={`segment-btn ${entryMode === 'full' ? 'active' : ''}`}
                  onClick={() => setEntryMode('full')}
                >
                  Full Entry
                </button>
              </div>
            )}
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={closeLogAttack} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body stack">
          {!isEditing && draft && (
            <div className="alert alert-info row-between">
              <span className="text-sm">An unsaved draft from earlier is available.</span>
              <div className="row" style={{ gap: '0.4rem' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={loadDraftIntoForm}>
                  Restore Draft
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => clearAttackDraft()}>
                  Discard
                </button>
              </div>
            </div>
          )}

          {errorMsg && <div className="alert alert-danger">{errorMsg}</div>}

          {overlapWarning && (
            <div className="alert alert-warning stack-sm">
              <div>
                <strong>Overlapping Ongoing Attack Warning:</strong> You already have an active ongoing attack. Are you sure you want to record a separate ongoing attack?
              </div>
              <div className="row" style={{ gap: '0.5rem' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOverlapWarning(null)}>
                  Cancel
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => executeSave(overlapWarning, true)}>
                  Yes, Save Separate Ongoing Attack
                </button>
              </div>
            </div>
          )}

          {/* QUICK LOG MODE */}
          {entryMode === 'quick' ? (
            <div className="stack">
              <p className="text-sm text-muted">
                Quick Log captures the essentials in seconds. You can add symptoms, triggers, medications, and functional impairment later.
              </p>
              <div className="grid-2">
                <div className="form-field">
                  <label className="form-label" htmlFor="ql-date">Date</label>
                  <input
                    id="ql-date"
                    type="date"
                    className="input"
                    value={form.startDate}
                    onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="ql-time">Start time</label>
                  <input
                    id="ql-time"
                    type="time"
                    className="input"
                    value={form.startTime}
                    onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
                  />
                </div>
              </div>

              <PainScalePicker
                label="Pain intensity (optional)"
                value={form.painPeak}
                onChange={(val) => setForm((p) => ({ ...p, painPeak: val }))}
                thresholds={settings.severityThresholds}
              />

              <div className="form-field" style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--sev-prostrating-bg)', border: '1px solid var(--sev-prostrating-border)' }}>
                <span className="form-label" style={{ color: 'var(--sev-prostrating-text)' }}>
                  Do you count this attack as Prostrating according to VA terms?
                </span>
                <span className="form-hint" style={{ marginBottom: '0.25rem' }}>
                  VA terms generally describe a prostrating attack as severe enough to force you to stop ordinary activities and rest or lie down.
                </span>
                <div className="row" role="group" aria-label="Prostrating according to VA terms">
                  {(['yes', 'no', 'unsure'] as TriState[]).map((val) => (
                    <button
                      key={val}
                      type="button"
                      className={`chip ${form.isProstrating === val ? 'selected' : ''}`}
                      onClick={() => setForm((p) => ({ ...p, isProstrating: p.isProstrating === val ? null : val }))}
                    >
                      {val.charAt(0).toUpperCase() + val.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="ql-remarks">Short remarks (optional)</label>
                <textarea
                  id="ql-remarks"
                  className="textarea"
                  placeholder="Brief note about what started or how you feel…"
                  value={form.remarks}
                  onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))}
                  style={{ minHeight: 90 }}
                />
              </div>

              <button
                type="button"
                id="btn-quick-save"
                className="btn btn-primary btn-lg"
                disabled={saving}
                onClick={() => executeSave('save')}
              >
                <Save size={18} /> {saving ? 'Saving…' : 'Save Attack'}
              </button>
            </div>
          ) : (
            /* FULL ENTRY FORM (9 expandable sections A-I) */
            <div className="stack-sm">
              {/* A. Attack Details */}
              <section className="accordion">
                <button type="button" className="accordion-header" onClick={() => toggleSection('details')}>
                  <span className="accordion-title-group">A. Attack Details</span>
                  {openSections.details ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {openSections.details && (
                  <div className="accordion-body">
                    <div className="grid-2">
                      <div className="form-field">
                        <label className="form-label" htmlFor="atk-start-date">Date of attack</label>
                        <input
                          id="atk-start-date"
                          type="date"
                          className="input"
                          value={form.startDate}
                          onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label" htmlFor="atk-start-time">Start time</label>
                        <input
                          id="atk-start-time"
                          type="time"
                          className="input"
                          value={form.startTime}
                          onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="row">
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={form.isOngoing}
                          onChange={(e) => setForm((p) => ({ ...p, isOngoing: e.target.checked }))}
                        />
                        <span>Ongoing attack (still active)</span>
                      </label>
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={form.isEstimated}
                          onChange={(e) => setForm((p) => ({ ...p, isEstimated: e.target.checked }))}
                        />
                        <span>Estimated time or duration</span>
                      </label>
                    </div>

                    {!form.isOngoing && (
                      <div className="grid-2">
                        <div className="form-field">
                          <label className="form-label" htmlFor="atk-end-date">End date</label>
                          <input
                            id="atk-end-date"
                            type="date"
                            className="input"
                            value={form.endDate}
                            onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                          />
                        </div>
                        <div className="form-field">
                          <label className="form-label" htmlFor="atk-end-time">End time</label>
                          <input
                            id="atk-end-time"
                            type="time"
                            className="input"
                            value={form.endTime}
                            onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))}
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid-2">
                      <div className="form-field">
                        <label className="checkbox-row">
                          <input
                            type="checkbox"
                            checked={form.durationIsManual}
                            onChange={(e) => setForm((p) => ({ ...p, durationIsManual: e.target.checked }))}
                          />
                          <span>Enter duration manually (minutes)</span>
                        </label>
                        {form.durationIsManual ? (
                          <input
                            type="number"
                            min="0"
                            className="input"
                            placeholder="e.g. 240 for 4 hours"
                            value={form.manualDurationMinutes}
                            onChange={(e) => setForm((p) => ({ ...p, manualDurationMinutes: e.target.value }))}
                          />
                        ) : (
                          <div className="text-sm text-secondary" style={{ padding: '0.4rem 0' }}>
                            Calculated duration: <strong>{form.isOngoing ? 'Ongoing' : formatDuration(computedDurationMinutes)}</strong>
                          </div>
                        )}
                      </div>
                      <div className="form-field">
                        <label className="form-label" htmlFor="atk-location">Location (optional)</label>
                        <input
                          id="atk-location"
                          type="text"
                          className="input"
                          placeholder="e.g. Home, Office, Driving"
                          value={form.location}
                          onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                        />
                      </div>
                    </div>

                    <PainScalePicker
                      label="Pain intensity at onset (1–10)"
                      value={form.painOnset}
                      onChange={(val) => setForm((p) => ({ ...p, painOnset: val }))}
                      thresholds={settings.severityThresholds}
                    />
                    <PainScalePicker
                      label="Peak pain intensity (1–10)"
                      value={form.painPeak}
                      onChange={(val) => setForm((p) => ({ ...p, painPeak: val }))}
                      thresholds={settings.severityThresholds}
                    />
                    <PainScalePicker
                      label="Pain intensity after treatment (1–10)"
                      value={form.painAfterTreatment}
                      onChange={(val) => setForm((p) => ({ ...p, painAfterTreatment: val }))}
                      thresholds={settings.severityThresholds}
                    />

                    <div className="grid-2">
                      <div className="form-field">
                        <label className="form-label" htmlFor="atk-severity">Severity</label>
                        <select
                          id="atk-severity"
                          className="select"
                          value={form.severityOverride ?? 'auto'}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              severityOverride: e.target.value === 'auto' ? null : (e.target.value as SeverityLevel),
                            }))
                          }
                        >
                          <option value="auto">Automatic from pain ({severityLabel(previewSeverity)})</option>
                          <option value="manageable">Manageable</option>
                          <option value="moderate">Moderate</option>
                          <option value="severe">Severe</option>
                        </select>
                        <span className="form-hint">Severity: Manageable, Moderate, or Severe.</span>
                      </div>

                      <div className="form-field" style={{ padding: '0.65rem 0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--sev-prostrating-bg)', border: '1px solid var(--sev-prostrating-border)' }}>
                        <span className="form-label" style={{ color: 'var(--sev-prostrating-text)' }}>
                          Do you count this attack as Prostrating according to VA terms?
                        </span>
                        <div className="row" role="group" aria-label="Prostrating according to VA terms">
                          {(['yes', 'no', 'unsure'] as TriState[]).map((val) => (
                            <button
                              key={val}
                              type="button"
                              id={`btn-va-prostrating-${val}`}
                              className={`chip ${form.isProstrating === val ? 'selected' : ''}`}
                              onClick={() => setForm((p) => ({ ...p, isProstrating: p.isProstrating === val ? null : val }))}
                            >
                              {val.charAt(0).toUpperCase() + val.slice(1)}
                            </button>
                          ))}
                        </div>
                        <span className="form-hint">Tracked separately from severity. Never auto-classified.</span>
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* B. Symptoms */}
              <section className="accordion">
                <button type="button" className="accordion-header" onClick={() => toggleSection('symptoms')}>
                  <span className="accordion-title-group">
                    B. Symptoms {form.symptoms.length > 0 && <span className="badge badge-teal">{form.symptoms.length}</span>}
                  </span>
                  {openSections.symptoms ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {openSections.symptoms && (
                  <div className="accordion-body">
                    <div className="chip-group">
                      {allSymptomOptions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={`chip ${form.symptoms.includes(s) ? 'selected' : ''}`}
                          onClick={() => toggleArrayItem('symptoms', s)}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <div className="row">
                      <input
                        type="text"
                        className="input"
                        style={{ flex: 1, minWidth: 180 }}
                        placeholder="Add custom symptom…"
                        value={customSymptomInput}
                        onChange={(e) => setCustomSymptomInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleAddCustomSymptom();
                          }
                        }}
                      />
                      <button type="button" className="btn btn-secondary" onClick={handleAddCustomSymptom}>
                        <Plus size={16} /> Add
                      </button>
                    </div>
                    <div className="form-field">
                      <label className="form-label" htmlFor="atk-symptom-remarks">Additional symptoms remarks</label>
                      <textarea
                        id="atk-symptom-remarks"
                        className="textarea"
                        style={{ minHeight: 72 }}
                        value={form.symptomsRemarks}
                        onChange={(e) => setForm((p) => ({ ...p, symptomsRemarks: e.target.value }))}
                      />
                    </div>
                  </div>
                )}
              </section>

              {/* C. Possible Triggers */}
              <section className="accordion">
                <button type="button" className="accordion-header" onClick={() => toggleSection('triggers')}>
                  <span className="accordion-title-group">
                    C. Possible / Suspected Triggers{' '}
                    {form.possibleTriggers.length > 0 && <span className="badge badge-teal">{form.possibleTriggers.length}</span>}
                  </span>
                  {openSections.triggers ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {openSections.triggers && (
                  <div className="accordion-body">
                    <p className="text-xs text-muted">
                      Record suspected or possible triggers only — these are personal observations, not confirmed medical causes.
                    </p>
                    <div className="chip-group">
                      {allTriggerOptions.map((t) => (
                        <button
                          key={t}
                          type="button"
                          className={`chip ${form.possibleTriggers.includes(t) ? 'selected' : ''}`}
                          onClick={() => toggleArrayItem('possibleTriggers', t)}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                    <div className="row">
                      <input
                        type="text"
                        className="input"
                        style={{ flex: 1, minWidth: 180 }}
                        placeholder="Add custom possible trigger…"
                        value={customTriggerInput}
                        onChange={(e) => setCustomTriggerInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleAddCustomTrigger();
                          }
                        }}
                      />
                      <button type="button" className="btn btn-secondary" onClick={handleAddCustomTrigger}>
                        <Plus size={16} /> Add
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {/* D. Medication Taken */}
              <section className="accordion">
                <button type="button" className="accordion-header" onClick={() => toggleSection('medications')}>
                  <span className="accordion-title-group">
                    D. Medications Taken{' '}
                    {form.medications.length > 0 && <span className="badge badge-teal">{form.medications.length}</span>}
                  </span>
                  {openSections.medications ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {openSections.medications && (
                  <div className="accordion-body">
                    <p className="text-xs text-muted">
                      Record medications you took as prescribed or self-reported. Migraine Diary never recommends dosages or treatment changes.
                    </p>
                    <div className="stack-sm">
                      <div className="text-xs fw-600 text-secondary">Quick-add Rescue Medications:</div>
                      <div className="chip-group">
                        {medPresets
                          .filter((m) => m.category === 'rescue' && m.status === 'active')
                          .map((m) => (
                            <button key={m.id} type="button" className="chip" onClick={() => addMedicationEntry(m.id)}>
                              + {m.name}
                            </button>
                          ))}
                      </div>
                      <div className="text-xs fw-600 text-secondary">Quick-add Preventive Medications:</div>
                      <div className="chip-group">
                        {medPresets
                          .filter((m) => m.category === 'preventive' && m.status === 'active')
                          .map((m) => (
                            <button key={m.id} type="button" className="chip" onClick={() => addMedicationEntry(m.id)}>
                              + {m.name}
                            </button>
                          ))}
                        <button type="button" className="chip" onClick={() => addMedicationEntry(undefined)}>
                          + Other medication
                        </button>
                      </div>
                    </div>

                    {form.medications.map((med, idx) => (
                      <div key={med.id} className="card card-compact stack-sm" style={{ background: 'var(--bg-surface-alt)' }}>
                        <div className="row-between">
                          <strong className="text-sm">Medication #{idx + 1}</strong>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => removeMedicationEntry(med.id)}
                          >
                            <Trash2 size={14} /> Remove
                          </button>
                        </div>
                        <div className="grid-3">
                          <div className="form-field">
                            <label className="form-label">Name</label>
                            <input
                              type="text"
                              className="input"
                              value={med.name}
                              onChange={(e) => updateMedicationEntry(med.id, { name: e.target.value })}
                            />
                          </div>
                          <div className="form-field">
                            <label className="form-label">Category</label>
                            <select
                              className="select"
                              value={med.category}
                              onChange={(e) => updateMedicationEntry(med.id, { category: e.target.value as 'rescue' | 'preventive' })}
                            >
                              <option value="rescue">Acute / Rescue</option>
                              <option value="preventive">Preventive</option>
                            </select>
                          </div>
                          <div className="grid-2" style={{ gap: '0.4rem' }}>
                            <div className="form-field">
                              <label className="form-label">Dosage</label>
                              <input
                                type="text"
                                className="input"
                                value={med.dosage}
                                onChange={(e) => updateMedicationEntry(med.id, { dosage: e.target.value })}
                              />
                            </div>
                            <div className="form-field">
                              <label className="form-label">Unit</label>
                              <select
                                className="select"
                                value={med.unit}
                                onChange={(e) => updateMedicationEntry(med.id, { unit: e.target.value })}
                              >
                                {MEDICATION_UNITS.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>

                        <div className="grid-3">
                          <div className="form-field">
                            <label className="form-label">Date taken</label>
                            <input
                              type="date"
                              className="input"
                              value={med.dateTaken}
                              onChange={(e) => updateMedicationEntry(med.id, { dateTaken: e.target.value })}
                            />
                          </div>
                          <div className="form-field">
                            <label className="form-label">Time taken</label>
                            <input
                              type="time"
                              className="input"
                              value={med.timeTaken}
                              onChange={(e) => updateMedicationEntry(med.id, { timeTaken: e.target.value })}
                            />
                          </div>
                          <div className="form-field">
                            <label className="form-label">Time until relief (min)</label>
                            <input
                              type="number"
                              min="0"
                              className="input"
                              placeholder="e.g. 60"
                              value={med.timeUntilReliefMinutes ?? ''}
                              onChange={(e) =>
                                updateMedicationEntry(med.id, {
                                  timeUntilReliefMinutes: e.target.value === '' ? null : Number(e.target.value),
                                })
                              }
                            />
                          </div>
                        </div>

                        <div className="grid-3">
                          <div className="form-field">
                            <label className="form-label">Pain before (1–10)</label>
                            <input
                              type="number"
                              min="1"
                              max="10"
                              className="input"
                              value={med.painBefore ?? ''}
                              onChange={(e) =>
                                updateMedicationEntry(med.id, {
                                  painBefore: e.target.value === '' ? null : Number(e.target.value),
                                })
                              }
                            />
                          </div>
                          <div className="form-field">
                            <label className="form-label">Pain after (1–10)</label>
                            <input
                              type="number"
                              min="1"
                              max="10"
                              className="input"
                              value={med.painAfter ?? ''}
                              onChange={(e) =>
                                updateMedicationEntry(med.id, {
                                  painAfter: e.target.value === '' ? null : Number(e.target.value),
                                })
                              }
                            />
                          </div>
                          <div className="form-field">
                            <label className="form-label">Duration of relief (min)</label>
                            <input
                              type="number"
                              min="0"
                              className="input"
                              value={med.durationOfReliefMinutes ?? ''}
                              onChange={(e) =>
                                updateMedicationEntry(med.id, {
                                  durationOfReliefMinutes: e.target.value === '' ? null : Number(e.target.value),
                                })
                              }
                            />
                          </div>
                        </div>

                        <div className="grid-2">
                          <div className="form-field">
                            <label className="form-label">Side effects</label>
                            <input
                              type="text"
                              className="input"
                              placeholder="Optional"
                              value={med.sideEffects}
                              onChange={(e) => updateMedicationEntry(med.id, { sideEffects: e.target.value })}
                            />
                          </div>
                          <div className="form-field">
                            <label className="form-label">Additional remarks</label>
                            <input
                              type="text"
                              className="input"
                              placeholder="Optional"
                              value={med.remarks}
                              onChange={(e) => updateMedicationEntry(med.id, { remarks: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* E. Relief & Effectiveness */}
              <section className="accordion">
                <button type="button" className="accordion-header" onClick={() => toggleSection('relief')}>
                  <span className="accordion-title-group">
                    E. Relief &amp; Effectiveness{' '}
                    {form.reliefOutcome && <span className="badge badge-teal">{RELIEF_LABELS[form.reliefOutcome]}</span>}
                  </span>
                  {openSections.relief ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {openSections.relief && (
                  <div className="accordion-body">
                    <div className="form-field">
                      <label className="form-label" htmlFor="atk-relief-outcome">Overall relief outcome</label>
                      <select
                        id="atk-relief-outcome"
                        className="select"
                        value={form.reliefOutcome ?? ''}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, reliefOutcome: (e.target.value || null) as ReliefOutcome | null }))
                        }
                      >
                        <option value="">Not recorded</option>
                        {(Object.keys(RELIEF_LABELS) as ReliefOutcome[]).map((key) => (
                          <option key={key} value={key}>
                            {RELIEF_LABELS[key]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-field">
                      <span className="form-label">Additional relief methods</span>
                      <div className="chip-group">
                        {RELIEF_METHODS.map((r) => (
                          <button
                            key={r}
                            type="button"
                            className={`chip ${form.reliefMethods.includes(r) ? 'selected' : ''}`}
                            onClick={() => toggleArrayItem('reliefMethods', r)}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="form-field">
                      <label className="form-label" htmlFor="atk-relief-remarks">Relief remarks</label>
                      <textarea
                        id="atk-relief-remarks"
                        className="textarea"
                        style={{ minHeight: 72 }}
                        value={form.reliefRemarks}
                        onChange={(e) => setForm((p) => ({ ...p, reliefRemarks: e.target.value }))}
                      />
                    </div>
                  </div>
                )}
              </section>

              {/* F. Functional Impairment */}
              <section className="accordion">
                <button type="button" className="accordion-header" onClick={() => toggleSection('functional')}>
                  <span className="accordion-title-group">
                    F. Functional Impairment{' '}
                    {form.impacts.length > 0 && <span className="badge badge-teal">{form.impacts.length}</span>}
                  </span>
                  {openSections.functional ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {openSections.functional && (
                  <div className="accordion-body">
                    <div className="chip-group">
                      {FUNCTIONAL_IMPACTS.map((imp) => (
                        <button
                          key={imp}
                          type="button"
                          className={`chip ${form.impacts.includes(imp) ? 'selected' : ''}`}
                          onClick={() => toggleArrayItem('impacts', imp)}
                        >
                          {imp}
                        </button>
                      ))}
                    </div>
                    <div className="grid-2">
                      <div className="form-field">
                        <label className="form-label" htmlFor="atk-work-missed">Work hours missed</label>
                        <input
                          id="atk-work-missed"
                          type="number"
                          min="0"
                          step="0.5"
                          className="input"
                          value={form.workHoursMissed}
                          onChange={(e) => setForm((p) => ({ ...p, workHoursMissed: e.target.value }))}
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label" htmlFor="atk-school-missed">School hours missed</label>
                        <input
                          id="atk-school-missed"
                          type="number"
                          min="0"
                          step="0.5"
                          className="input"
                          value={form.schoolHoursMissed}
                          onChange={(e) => setForm((p) => ({ ...p, schoolHoursMissed: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="grid-2">
                      <div className="form-field">
                        <label className="form-label" htmlFor="atk-activities-canceled">Activities canceled</label>
                        <input
                          id="atk-activities-canceled"
                          type="text"
                          className="input"
                          value={form.activitiesCanceled}
                          onChange={(e) => setForm((p) => ({ ...p, activitiesCanceled: e.target.value }))}
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label" htmlFor="atk-assistance">Assistance received</label>
                        <input
                          id="atk-assistance"
                          type="text"
                          className="input"
                          value={form.assistanceReceived}
                          onChange={(e) => setForm((p) => ({ ...p, assistanceReceived: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="grid-2">
                      <div className="form-field">
                        <label className="form-label" htmlFor="atk-appts-missed">Medical appointments missed</label>
                        <input
                          id="atk-appts-missed"
                          type="text"
                          className="input"
                          value={form.medicalAppointmentsMissed}
                          onChange={(e) => setForm((p) => ({ ...p, medicalAppointmentsMissed: e.target.value }))}
                        />
                      </div>
                      <div className="stack-sm" style={{ justifyContent: 'center' }}>
                        <label className="checkbox-row">
                          <input
                            type="checkbox"
                            checked={form.supervisorNotified}
                            onChange={(e) => setForm((p) => ({ ...p, supervisorNotified: e.target.checked }))}
                          />
                          <span>Supervisor notified</span>
                        </label>
                        <label className="checkbox-row">
                          <input
                            type="checkbox"
                            checked={form.urgentCareOrEdVisit}
                            onChange={(e) => setForm((p) => ({ ...p, urgentCareOrEdVisit: e.target.checked }))}
                          />
                          <span>Urgent care / ED visit</span>
                        </label>
                      </div>
                    </div>
                    {form.urgentCareOrEdVisit && (
                      <div className="form-field">
                        <label className="form-label" htmlFor="atk-ed-notes">Urgent care / ED notes</label>
                        <input
                          id="atk-ed-notes"
                          type="text"
                          className="input"
                          value={form.urgentCareNotes}
                          onChange={(e) => setForm((p) => ({ ...p, urgentCareNotes: e.target.value }))}
                        />
                      </div>
                    )}
                    <div className="form-field">
                      <label className="form-label" htmlFor="atk-func-remarks">Additional functional impairment remarks</label>
                      <textarea
                        id="atk-func-remarks"
                        className="textarea"
                        style={{ minHeight: 72 }}
                        value={form.functionalRemarks}
                        onChange={(e) => setForm((p) => ({ ...p, functionalRemarks: e.target.value }))}
                      />
                    </div>
                  </div>
                )}
              </section>

              {/* G. Prostrating Attack Documentation */}
              <section className="accordion">
                <button type="button" className="accordion-header" onClick={() => toggleSection('prostrating')}>
                  <span className="accordion-title-group">
                    G. Prostrating Attack Documentation (Optional)
                    {form.isProstrating === 'yes' && <span className="badge badge-prostrating">Prostrating</span>}
                  </span>
                  {openSections.prostrating ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {openSections.prostrating && (
                  <div className="accordion-body">
                    <div className="alert alert-info text-xs">
                      <div>
                        <strong>Educational note (neutral):</strong> In clinical and VA documentation contexts, <em>prostrating</em> generally refers to an attack intense enough to force a person to stop ordinary activity and rest or lie down. Record only your actual experience. This app does not predict VA disability ratings.
                      </div>
                    </div>

                    <div className="form-field">
                      <span className="form-label">Do you count this attack as Prostrating according to VA terms?</span>
                      <div className="row">
                        {(['yes', 'no', 'unsure'] as TriState[]).map((val) => (
                          <button
                            key={val}
                            type="button"
                            className={`chip ${form.isProstrating === val ? 'selected' : ''}`}
                            onClick={() => setForm((p) => ({ ...p, isProstrating: p.isProstrating === val ? null : val }))}
                          >
                            {val.charAt(0).toUpperCase() + val.slice(1)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="stack-sm" style={{ gap: '0.2rem' }}>
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={form.requiredStoppingActivities}
                          onChange={(e) => setForm((p) => ({ ...p, requiredStoppingActivities: e.target.checked }))}
                        />
                        <span>Required stopping normal activities</span>
                      </label>
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={form.requiredLyingDown}
                          onChange={(e) => setForm((p) => ({ ...p, requiredLyingDown: e.target.checked }))}
                        />
                        <span>Required lying down</span>
                      </label>
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={form.ordinaryActivitiesImpossible}
                          onChange={(e) => setForm((p) => ({ ...p, ordinaryActivitiesImpossible: e.target.checked }))}
                        />
                        <span>Ordinary activities were impossible to perform</span>
                      </label>
                    </div>

                    <div className="form-field">
                      <label className="form-label" htmlFor="atk-incap-min">Duration of functional incapacitation (minutes)</label>
                      <input
                        id="atk-incap-min"
                        type="number"
                        min="0"
                        className="input"
                        value={form.incapacitationDurationMinutes}
                        onChange={(e) => setForm((p) => ({ ...p, incapacitationDurationMinutes: e.target.value }))}
                      />
                    </div>

                    <div className="form-field">
                      <label className="form-label" htmlFor="atk-prostrating-remarks">Additional remarks</label>
                      <textarea
                        id="atk-prostrating-remarks"
                        className="textarea"
                        style={{ minHeight: 72 }}
                        value={form.prostratingRemarks}
                        onChange={(e) => setForm((p) => ({ ...p, prostratingRemarks: e.target.value }))}
                      />
                    </div>
                  </div>
                )}
              </section>

              {/* H. Personal Diary & Remarks */}
              <section className="accordion">
                <button type="button" className="accordion-header" onClick={() => toggleSection('remarks')}>
                  <span className="accordion-title-group">H. Personal Diary &amp; Remarks</span>
                  {openSections.remarks ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {openSections.remarks && (
                  <div className="accordion-body">
                    <div className="form-field">
                      <label className="form-label" htmlFor="atk-diary-remarks">
                        Describe what happened during this migraine attack.
                      </label>
                      <textarea
                        id="atk-diary-remarks"
                        className="textarea"
                        style={{ minHeight: 150 }}
                        placeholder="Before the attack, onset time, what you were doing, how symptoms progressed, medications taken, whether they helped, impact on daily activities/work, and what happened afterward…"
                        value={form.remarks}
                        onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))}
                      />
                      <span className="form-hint">Draft remarks are automatically saved locally to prevent accidental loss.</span>
                    </div>
                  </div>
                )}
              </section>

              {/* I. Post-Migraine Recovery */}
              <section className="accordion">
                <button type="button" className="accordion-header" onClick={() => toggleSection('recovery')}>
                  <span className="accordion-title-group">
                    I. Post-Migraine Recovery{' '}
                    {form.recoverySymptoms.length > 0 && <span className="badge badge-teal">{form.recoverySymptoms.length}</span>}
                  </span>
                  {openSections.recovery ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {openSections.recovery && (
                  <div className="accordion-body">
                    <div className="chip-group">
                      {RECOVERY_SYMPTOMS.map((rs) => (
                        <button
                          key={rs}
                          type="button"
                          className={`chip ${form.recoverySymptoms.includes(rs) ? 'selected' : ''}`}
                          onClick={() => toggleArrayItem('recoverySymptoms', rs)}
                        >
                          {rs}
                        </button>
                      ))}
                    </div>
                    <div className="grid-3">
                      <div className="form-field">
                        <label className="form-label" htmlFor="atk-rec-min">Recovery duration (min)</label>
                        <input
                          id="atk-rec-min"
                          type="number"
                          min="0"
                          className="input"
                          value={form.recoveryDurationMinutes}
                          onChange={(e) => setForm((p) => ({ ...p, recoveryDurationMinutes: e.target.value }))}
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label" htmlFor="atk-rec-date">Resumed normal date</label>
                        <input
                          id="atk-rec-date"
                          type="date"
                          className="input"
                          value={form.resumedNormalDate}
                          onChange={(e) => setForm((p) => ({ ...p, resumedNormalDate: e.target.value }))}
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label" htmlFor="atk-rec-time">Resumed normal time</label>
                        <input
                          id="atk-rec-time"
                          type="time"
                          className="input"
                          value={form.resumedNormalTime}
                          onChange={(e) => setForm((p) => ({ ...p, resumedNormalTime: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="form-field">
                      <label className="form-label" htmlFor="atk-rec-remarks">Additional recovery remarks</label>
                      <textarea
                        id="atk-rec-remarks"
                        className="textarea"
                        style={{ minHeight: 72 }}
                        value={form.recoveryRemarks}
                        onChange={(e) => setForm((p) => ({ ...p, recoveryRemarks: e.target.value }))}
                      />
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <div className="row" style={{ gap: '0.45rem' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={closeLogAttack}>
              Cancel
            </button>
            {!isEditing && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleManualDraftSave}>
                Save Draft
              </button>
            )}
          </div>
          <div className="row" style={{ gap: '0.45rem' }}>
            {!isEditing && (
              <button
                type="button"
                className="btn btn-navy btn-sm"
                disabled={saving}
                onClick={() => executeSave('ongoing')}
              >
                Save as Ongoing
              </button>
            )}
            {!isEditing && (
              <button
                type="button"
                id="btn-save-add-another"
                className="btn btn-secondary btn-sm"
                disabled={saving}
                onClick={() => executeSave('addAnother')}
              >
                Save &amp; Add Another
              </button>
            )}
            <button
              type="button"
              id="btn-save-attack"
              className="btn btn-primary"
              disabled={saving}
              onClick={() => executeSave('save')}
            >
              <Save size={16} /> {saving ? 'Saving…' : isEditing ? 'Save Changes' : 'Save Attack'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
