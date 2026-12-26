import React, { useMemo, useState } from 'react';
import { Download, Eye, FileSpreadsheet, FileText, Printer, Share2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MONTH_NAMES, REPORT_FOOTER_TEXT } from '../constants/defaults';
import { calculateMonthStats, calculateYearStats } from '../utils/calculations';
import { formatDuration, formatHoursDecimal, safeFilenameDate } from '../utils/dateTime';
import { generatePdfReport, type ReportType } from '../utils/pdfReport';
import { buildAttacksCsv, shareFileIfSupported, triggerBrowserDownload } from '../utils/export';
import { createBackupBundle } from '../db/database';

const REPORT_TYPES: Array<{ id: ReportType; label: string; desc: string }> = [
  { id: 'annual_full', label: 'Full Annual Medical Summary', desc: 'Cover page, executive summary, annual chart, 12-month table, and all 12 individual monthly sections.' },
  { id: 'annual_summary', label: 'Annual Summary-Only Report', desc: 'Executive summary, chart, and 12-month comparison table without individual monthly detail pages.' },
  { id: 'last_3_months', label: 'Last 3 Months Medical Summary', desc: 'Executive summary, 3-month comparison table, chart, and all 3 monthly sections with calendars & remarks.' },
  { id: 'last_6_months', label: 'Last 6 Months Medical Summary', desc: 'Executive summary, 6-month comparison table, chart, and all 6 monthly sections with calendars & remarks.' },
  { id: 'monthly_full', label: 'Monthly Medical Summary', desc: 'Full calendar, KPIs, medication summary, diary table, and detailed attack descriptions.' },
  { id: 'monthly_diary', label: 'Monthly Migraine Diary', desc: 'Focused monthly table and individual attack remarks.' },
  { id: 'calendar_only', label: 'Calendar-Only Report', desc: 'Printable monthly calendar grid with Manageable, Moderate, Severe, and Prostrating [PRO] symbols.' },
  { id: 'individual_attack', label: 'Individual Attack Report', desc: 'Detailed printable sheet for a single attack record.' },
  { id: 'medication_effectiveness', label: 'Medication Effectiveness Report', desc: 'Usage counts, relief outcomes, and average relief times by medication.' },
  { id: 'functional_impairment', label: 'Functional Impairment Report', desc: 'Work/school hours missed, severity, VA prostrating status, and activity impacts.' },
  { id: 'custom_range', label: 'Custom Date Range Report', desc: 'Full attack details across any chosen start and end dates.' },
];

export const ReportsPage: React.FC = () => {
  const { attacks, checkIns, settings, selectedYear, selectedMonth, setSelectedYear, setSelectedMonth, showToast } = useApp();

  const [reportType, setReportType] = useState<ReportType>('annual_full');
  const [customStartDate, setCustomStartDate] = useState(`${selectedYear}-01-01`);
  const [customEndDate, setCustomEndDate] = useState(`${selectedYear}-12-31`);
  const [individualAttackId, setIndividualAttackId] = useState(attacks[0]?.id || '');

  const [includePatientInfo, setIncludePatientInfo] = useState(true);
  const [includeCharts, setIncludeCharts] = useState(true);
  const [includeCalendar, setIncludeCalendar] = useState(true);
  const [includeRemarks, setIncludeRemarks] = useState(true);
  const [includeProstrating, setIncludeProstrating] = useState(true);
  const [includeRecovery, setIncludeRecovery] = useState(true);
  const [includeFunctional, setIncludeFunctional] = useState(true);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const yearStats = useMemo(() => calculateYearStats(attacks, checkIns, selectedYear), [attacks, checkIns, selectedYear]);
  const monthStats = useMemo(
    () => calculateMonthStats(attacks, checkIns, selectedYear, selectedMonth),
    [attacks, checkIns, selectedYear, selectedMonth],
  );

  const buildReport = () =>
    generatePdfReport(attacks, checkIns, settings, {
      type: reportType,
      year: selectedYear,
      monthIndex0: selectedMonth,
      customStartDate,
      customEndDate,
      individualAttackId: individualAttackId || attacks[0]?.id,
      includePatientInfo,
      includeCharts,
      includeCalendar,
      includeRemarks,
      includeProstrating,
      includeRecovery,
      includeFunctional,
    });

  const handleDownloadPdf = async () => {
    setGenerating(true);
    try {
      const { doc, filename } = buildReport();
      const blob = doc.output('blob');
      triggerBrowserDownload(blob, filename, 'application/pdf');
      showToast(`Generated ${filename}`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to generate PDF report.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleSharePdf = async () => {
    try {
      const { doc, filename } = buildReport();
      const blob = doc.output('blob');
      const shared = await shareFileIfSupported(blob, filename, 'Migraine Diary Report');
      if (!shared) {
        triggerBrowserDownload(blob, filename, 'application/pdf');
        showToast('Direct sharing unavailable on this browser — downloaded PDF instead.', 'info');
      }
    } catch {
      showToast('Could not share report.', 'error');
    }
  };

  const handlePreviewPdf = () => {
    try {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const { doc } = buildReport();
      const blob = doc.output('blob');
      setPreviewUrl(URL.createObjectURL(blob));
    } catch {
      showToast('Could not build PDF preview.', 'error');
    }
  };

  const handleExportCsv = () => {
    const csv = buildAttacksCsv(attacks, settings.dateFormat, settings.timeFormat);
    const filename = `Migraine_Diary_Export_${selectedYear}.csv`;
    triggerBrowserDownload(csv, filename, 'text/csv;charset=utf-8');
    showToast(`Exported ${filename}`, 'success');
  };

  const handleExportJson = async () => {
    const bundle = await createBackupBundle();
    const filename = `Migraine_Diary_Backup_${safeFilenameDate()}.json`;
    triggerBrowserDownload(JSON.stringify(bundle, null, 2), filename, 'application/json');
    showToast(`Downloaded ${filename}`, 'success');
  };

  return (
    <div className="stack-lg">
      {/* Report Configuration */}
      <div className="card stack">
        <div>
          <h2>Generate Medical Report</h2>
          <p className="text-sm text-muted">
            All PDFs are generated 100% locally in your browser using US Letter formatting, grayscale-friendly severity symbols, and full untruncated remarks.
          </p>
        </div>

        <div className="grid-2">
          <div className="form-field">
            <label className="form-label" htmlFor="rep-type">Report type</label>
            <select
              id="rep-type"
              className="select"
              value={reportType}
              onChange={(e) => setReportType(e.target.value as ReportType)}
            >
              {REPORT_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <span className="form-hint">{REPORT_TYPES.find((t) => t.id === reportType)?.desc}</span>
          </div>

          <div className="grid-2">
            <div className="form-field">
              <label className="form-label" htmlFor="rep-year">Calendar year</label>
              <select
                id="rep-year"
                className="select"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
              >
                {Array.from({ length: 12 }, (_, i) => new Date().getFullYear() + 1 - i).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            {(reportType === 'monthly_full' || reportType === 'monthly_diary' || reportType === 'calendar_only' || reportType === 'last_3_months' || reportType === 'last_6_months') && (
              <div className="form-field">
                <label className="form-label" htmlFor="rep-month">
                  {reportType === 'last_3_months' || reportType === 'last_6_months' ? 'Ending month' : 'Month'}
                </label>
                <select
                  id="rep-month"
                  className="select"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                >
                  {MONTH_NAMES.map((m, idx) => (
                    <option key={m} value={idx}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {reportType === 'custom_range' && (
          <div className="grid-2">
            <div className="form-field">
              <label className="form-label" htmlFor="rep-start">Start date</label>
              <input id="rep-start" type="date" className="input" value={customStartDate} onChange={(e) => setCustomStartDate(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="rep-end">End date</label>
              <input id="rep-end" type="date" className="input" value={customEndDate} onChange={(e) => setCustomEndDate(e.target.value)} />
            </div>
          </div>
        )}

        {reportType === 'individual_attack' && (
          <div className="form-field">
            <label className="form-label" htmlFor="rep-attack">Select attack</label>
            <select
              id="rep-attack"
              className="select"
              value={individualAttackId}
              onChange={(e) => setIndividualAttackId(e.target.value)}
            >
              {attacks.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {a.startDate} ({a.painPeak ?? '—'}/10)
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Included Sections */}
        <div className="form-field">
          <span className="form-label">Include sections</span>
          <div className="grid-3">
            <label className="checkbox-row">
              <input type="checkbox" checked={includePatientInfo} onChange={(e) => setIncludePatientInfo(e.target.checked)} />
              <span>Patient identification</span>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={includeCharts} onChange={(e) => setIncludeCharts(e.target.checked)} />
              <span>Frequency chart</span>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={includeCalendar} onChange={(e) => setIncludeCalendar(e.target.checked)} />
              <span>Monthly calendars</span>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={includeFunctional} onChange={(e) => setIncludeFunctional(e.target.checked)} />
              <span>Functional impairment</span>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={includeProstrating} onChange={(e) => setIncludeProstrating(e.target.checked)} />
              <span>Prostrating (VA terms) details</span>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={includeRecovery} onChange={(e) => setIncludeRecovery(e.target.checked)} />
              <span>Recovery information</span>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={includeRemarks} onChange={(e) => setIncludeRemarks(e.target.checked)} />
              <span>Complete diary remarks</span>
            </label>
          </div>
        </div>

        {/* Actions */}
        <div className="row" style={{ gap: '0.55rem' }}>
          <button type="button" id="btn-download-pdf" className="btn btn-primary" disabled={generating} onClick={handleDownloadPdf}>
            <Download size={16} /> {generating ? 'Generating PDF…' : 'Download PDF Report'}
          </button>
          <button
            type="button"
            id="btn-quick-3m-pdf"
            className="btn btn-navy btn-sm"
            disabled={generating}
            onClick={() => {
              const { doc, filename } = generatePdfReport(attacks, checkIns, settings, {
                type: 'last_3_months',
                year: selectedYear,
                monthIndex0: selectedMonth,
                includePatientInfo,
                includeCharts,
                includeCalendar,
                includeRemarks,
                includeProstrating,
                includeRecovery,
                includeFunctional,
              });
              triggerBrowserDownload(doc.output('blob'), filename, 'application/pdf');
              showToast(`Generated ${filename}`, 'success');
            }}
          >
            <Download size={15} /> Last 3 Months PDF
          </button>
          <button
            type="button"
            id="btn-quick-6m-pdf"
            className="btn btn-navy btn-sm"
            disabled={generating}
            onClick={() => {
              const { doc, filename } = generatePdfReport(attacks, checkIns, settings, {
                type: 'last_6_months',
                year: selectedYear,
                monthIndex0: selectedMonth,
                includePatientInfo,
                includeCharts,
                includeCalendar,
                includeRemarks,
                includeProstrating,
                includeRecovery,
                includeFunctional,
              });
              triggerBrowserDownload(doc.output('blob'), filename, 'application/pdf');
              showToast(`Generated ${filename}`, 'success');
            }}
          >
            <Download size={15} /> Last 6 Months PDF
          </button>
          <button type="button" className="btn btn-secondary" onClick={handlePreviewPdf}>
            <Eye size={16} /> Preview PDF
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleSharePdf}>
            <Share2 size={16} /> Share
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={16} /> Print Page
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleExportCsv}>
            <FileSpreadsheet size={16} /> Export CSV
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleExportJson}>
            <FileText size={16} /> JSON Backup
          </button>
        </div>

        <p className="text-xs text-muted">Footer included on every PDF page: &ldquo;{REPORT_FOOTER_TEXT}&rdquo;</p>
      </div>

      {/* Live Snapshot Summary */}
      <div className="grid-2">
        <div className="card stack-sm">
          <h3>{selectedYear} Annual Summary Snapshot</h3>
          <div className="grid-2 text-sm">
            <div>Total attacks: <strong>{yearStats.totalAttacks}</strong></div>
            <div>Migraine days: <strong>{yearStats.migraineDays}</strong></div>
            <div>Confirmed free: <strong>{yearStats.confirmedMigraineFreeDays}</strong></div>
            <div>Prostrating: <strong>{yearStats.prostratingCount}</strong></div>
            <div>Avg pain: <strong>{yearStats.avgPain !== null ? yearStats.avgPain.toFixed(1) : '—'}</strong></div>
            <div>Avg duration: <strong>{formatDuration(yearStats.avgDurationMinutes)}</strong></div>
            <div>Total hours: <strong>{formatHoursDecimal(yearStats.totalMigraineMinutes)}</strong></div>
            <div>Work missed: <strong>{yearStats.workHoursMissed.toFixed(1)}h</strong></div>
          </div>
        </div>
        <div className="card stack-sm">
          <h3>{MONTH_NAMES[selectedMonth]} {selectedYear} Snapshot</h3>
          <div className="grid-2 text-sm">
            <div>Total attacks: <strong>{monthStats.totalAttacks}</strong></div>
            <div>Migraine days: <strong>{monthStats.migraineDays}</strong></div>
            <div>Confirmed free: <strong>{monthStats.confirmedMigraineFreeDays}</strong></div>
            <div>Prostrating: <strong>{monthStats.prostratingCount}</strong></div>
            <div>Avg pain: <strong>{monthStats.avgPain !== null ? monthStats.avgPain.toFixed(1) : '—'}</strong></div>
            <div>Avg duration: <strong>{formatDuration(monthStats.avgDurationMinutes)}</strong></div>
            <div>Total hours: <strong>{formatHoursDecimal(monthStats.totalMigraineMinutes)}</strong></div>
            <div>Work missed: <strong>{monthStats.workHoursMissed.toFixed(1)}h</strong></div>
          </div>
        </div>
      </div>

      {/* Embedded Preview */}
      {previewUrl && (
        <div className="card stack-sm">
          <div className="row-between">
            <h3>PDF Preview</h3>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                URL.revokeObjectURL(previewUrl);
                setPreviewUrl(null);
              }}
            >
              Close Preview
            </button>
          </div>
          <iframe
            title="PDF Report Preview"
            src={previewUrl}
            style={{ width: '100%', height: 640, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }}
          />
        </div>
      )}
    </div>
  );
};
