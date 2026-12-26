import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { MedicationPreset } from '../types/models';
import { MEDICATION_UNITS } from '../constants/defaults';
import { calculateMedicationStats } from '../utils/calculations';
import { formatDuration } from '../utils/dateTime';
import { generateId } from '../utils/id';
import { HorizontalRankList } from '../components/Charts';

export const MedicationsPage: React.FC = () => {
  const { attacks, medications, upsertMedication, removeMedication, showToast } = useApp();
  const [editing, setEditing] = useState<MedicationPreset | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [defaultDosage, setDefaultDosage] = useState('');
  const [defaultUnit, setDefaultUnit] = useState('mg');
  const [category, setCategory] = useState<'preventive' | 'rescue'>('rescue');
  const [prescribedFrequency, setPrescribedFrequency] = useState('');
  const [startDate, setStartDate] = useState('');
  const [discontinuationDate, setDiscontinuationDate] = useState('');
  const [prescribingProvider, setPrescribingProvider] = useState('');
  const [status, setStatus] = useState<'active' | 'discontinued'>('active');
  const [notes, setNotes] = useState('');

  const medStats = useMemo(() => calculateMedicationStats(attacks), [attacks]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setDefaultDosage('');
    setDefaultUnit('mg');
    setCategory('rescue');
    setPrescribedFrequency('');
    setStartDate('');
    setDiscontinuationDate('');
    setPrescribingProvider('');
    setStatus('active');
    setNotes('');
    setShowForm(true);
  };

  const openEdit = (m: MedicationPreset) => {
    setEditing(m);
    setName(m.name);
    setDefaultDosage(m.defaultDosage);
    setDefaultUnit(m.defaultUnit);
    setCategory(m.category);
    setPrescribedFrequency(m.prescribedFrequency);
    setStartDate(m.startDate);
    setDiscontinuationDate(m.discontinuationDate);
    setPrescribingProvider(m.prescribingProvider);
    setStatus(m.status);
    setNotes(m.notes);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const nowIso = new Date().toISOString();
    const record: MedicationPreset = {
      id: editing?.id || generateId(),
      name: name.trim(),
      defaultDosage: defaultDosage.trim(),
      defaultUnit,
      category,
      prescribedFrequency: prescribedFrequency.trim(),
      startDate,
      discontinuationDate,
      prescribingProvider: prescribingProvider.trim(),
      status,
      notes: notes.trim(),
      isBuiltIn: editing?.isBuiltIn ?? false,
      createdAt: editing?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    await upsertMedication(record);
    showToast(editing ? `Updated ${record.name}.` : `Added ${record.name}.`, 'success');
    setShowForm(false);
  };

  const rescueMeds = medications.filter((m) => m.category === 'rescue');
  const preventiveMeds = medications.filter((m) => m.category === 'preventive');

  return (
    <div className="stack-lg">
      <div className="row-between">
        <div>
          <h2>Personal Medication List &amp; Effectiveness</h2>
          <p className="text-sm text-muted">
            Track prescribed medications and compare user-reported relief outcomes. Missing relief information is never counted as successful treatment.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openNew}>
          <Plus size={16} /> Add Medication
        </button>
      </div>

      <div className="alert alert-info text-xs">
        Migraine Diary does not recommend dosages, prescribe treatments, or advise medication changes. Always consult your licensed healthcare provider or neurologist.
      </div>

      {/* Effectiveness Comparison Table */}
      <div className="card stack-sm">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h3 className="card-title">Medication Usage &amp; Reported Relief Statistics</h3>
          <span className="text-xs text-muted">All recorded attacks</span>
        </div>
        {medStats.length === 0 ? (
          <p className="text-sm text-muted">No medication uses logged in attack records yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Medication</th>
                  <th>Uses</th>
                  <th>Use Days</th>
                  <th>Avg Time to Relief</th>
                  <th>Complete</th>
                  <th>Significant</th>
                  <th>Partial</th>
                  <th>Temporary</th>
                  <th>None</th>
                  <th>Worsened</th>
                  <th>Not Eval.</th>
                  <th>Reported Side Effects</th>
                </tr>
              </thead>
              <tbody>
                {medStats.map((s) => (
                  <tr key={s.name}>
                    <td className="fw-600">{s.name}</td>
                    <td className="tabular">{s.uses}</td>
                    <td className="tabular">{s.useDays}</td>
                    <td className="tabular">
                      {s.avgTimeUntilReliefMinutes !== null ? `${formatDuration(s.avgTimeUntilReliefMinutes)} (n=${s.timeUntilReliefCount})` : '—'}
                    </td>
                    <td className="tabular">{s.completeCount}</td>
                    <td className="tabular">{s.significantCount}</td>
                    <td className="tabular">{s.partialCount}</td>
                    <td className="tabular">{s.temporaryCount}</td>
                    <td className="tabular">{s.noneCount}</td>
                    <td className="tabular">{s.worsenedCount}</td>
                    <td className="tabular text-muted">{s.notEvaluatedCount}</td>
                    <td style={{ maxWidth: 200 }}>{s.sideEffects.length > 0 ? s.sideEffects.join('; ') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Visual comparison */}
      {medStats.length > 0 && (
        <div className="grid-2">
          <div className="card stack-sm">
            <h3 className="card-title">Total Recorded Uses by Medication</h3>
            <HorizontalRankList
              items={medStats.map((s) => ({ name: s.name, count: s.uses, sublabel: `${s.useDays} day(s)` }))}
              barColor="var(--color-teal-600)"
            />
          </div>
          <div className="card stack-sm">
            <h3 className="card-title">Complete or Significant Relief Frequency</h3>
            <HorizontalRankList
              items={medStats.map((s) => ({
                name: s.name,
                count: s.completeCount + s.significantCount,
                sublabel: `of ${s.uses} use(s)`,
              }))}
              barColor="var(--sev-manageable-solid)"
            />
          </div>
        </div>
      )}

      {/* Personal Medication Lists separated by category */}
      <div className="grid-2">
        {[
          { title: 'Acute / Rescue Medications', list: rescueMeds },
          { title: 'Preventive Medications', list: preventiveMeds },
        ].map((group) => (
          <div key={group.title} className="card stack-sm">
            <h3 className="card-title">{group.title}</h3>
            {group.list.length === 0 ? (
              <p className="text-sm text-muted">None listed.</p>
            ) : (
              <div className="stack-sm">
                {group.list.map((m) => (
                  <div key={m.id} className="diary-card">
                    <div className="row-between">
                      <div>
                        <strong className="text-sm">{m.name}</strong>{' '}
                        <span className={`badge ${m.status === 'active' ? 'badge-manageable' : 'badge-neutral'}`}>
                          {m.status === 'active' ? 'Active' : 'Discontinued'}
                        </span>
                      </div>
                      <div className="row" style={{ gap: '0.2rem' }}>
                        <button type="button" className="btn btn-ghost btn-icon" aria-label={`Edit ${m.name}`} onClick={() => openEdit(m)}>
                          <Edit3 size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          aria-label={`Remove ${m.name}`}
                          onClick={() => removeMedication(m.id)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                    <div className="text-xs text-secondary">
                      Dosage: <strong>{m.defaultDosage ? `${m.defaultDosage} ${m.defaultUnit}` : 'Not set'}</strong>
                      {m.prescribedFrequency ? ` • ${m.prescribedFrequency}` : ''}
                    </div>
                    {m.prescribingProvider && <div className="text-xs text-muted">Provider: {m.prescribingProvider}</div>}
                    {(m.startDate || m.discontinuationDate) && (
                      <div className="text-xs text-muted">
                        {m.startDate ? `Started: ${m.startDate}` : ''}
                        {m.discontinuationDate ? ` • Discontinued: ${m.discontinuationDate}` : ''}
                      </div>
                    )}
                    {m.notes && <div className="text-xs text-muted">{m.notes}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Add/Edit Medication Modal */}
      {showForm && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={editing ? 'Edit Medication' : 'Add Medication'}>
          <div className="modal-dialog modal-sm">
            <div className="modal-header">
              <h2>{editing ? 'Edit Medication' : 'Add Medication'}</h2>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setShowForm(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div className="modal-body stack-sm">
                <div className="form-field">
                  <label className="form-label" htmlFor="med-name">Medication name</label>
                  <input id="med-name" type="text" required className="input" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="grid-2">
                  <div className="form-field">
                    <label className="form-label" htmlFor="med-cat">Category</label>
                    <select id="med-cat" className="select" value={category} onChange={(e) => setCategory(e.target.value as 'rescue' | 'preventive')}>
                      <option value="rescue">Acute / Rescue</option>
                      <option value="preventive">Preventive</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="med-status">Status</label>
                    <select id="med-status" className="select" value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'discontinued')}>
                      <option value="active">Active</option>
                      <option value="discontinued">Discontinued</option>
                    </select>
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-field">
                    <label className="form-label" htmlFor="med-dosage">Prescribed dosage</label>
                    <input id="med-dosage" type="text" className="input" value={defaultDosage} onChange={(e) => setDefaultDosage(e.target.value)} />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="med-unit">Unit</label>
                    <select id="med-unit" className="select" value={defaultUnit} onChange={(e) => setDefaultUnit(e.target.value)}>
                      {MEDICATION_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="med-freq">Prescribed frequency</label>
                  <input id="med-freq" type="text" className="input" placeholder="e.g. Daily, As needed" value={prescribedFrequency} onChange={(e) => setPrescribedFrequency(e.target.value)} />
                </div>
                <div className="grid-2">
                  <div className="form-field">
                    <label className="form-label" htmlFor="med-start">Start date</label>
                    <input id="med-start" type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="med-end">Discontinuation date</label>
                    <input id="med-end" type="date" className="input" value={discontinuationDate} onChange={(e) => setDiscontinuationDate(e.target.value)} />
                  </div>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="med-provider">Prescribing provider</label>
                  <input id="med-provider" type="text" className="input" value={prescribingProvider} onChange={(e) => setPrescribingProvider(e.target.value)} />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="med-notes">Personal notes</label>
                  <textarea id="med-notes" className="textarea" style={{ minHeight: 75 }} value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Medication
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
