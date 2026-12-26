import { describe, expect, it } from 'vitest';
import { generatePdfReport } from '../utils/pdfReport';
import { buildDemoDataset } from '../data/demoData';
import { createDefaultSettings, REPORT_FOOTER_TEXT } from '../constants/defaults';

describe('PDF report generation', () => {
  it('generates full 12-month Annual Medical Summary PDF with exact title and footer', () => {
    const demo = buildDemoDataset(2026);
    const settings = createDefaultSettings();
    settings.patientProfile.fullName = 'Alex Sample (Fictional)';
    settings.patientProfile.healthcareProvider = 'Dr. Jordan Patel (Neurology)';

    const { doc, filename } = generatePdfReport(demo.attacks, demo.checkIns, settings, {
      type: 'annual_full',
      year: 2026,
      monthIndex0: 0,
      includePatientInfo: true,
      includeCharts: true,
      includeCalendar: true,
      includeRemarks: true,
      includeProstrating: true,
      includeRecovery: true,
      includeFunctional: true,
    });

    expect(filename).toBe('Migraine_Diary_Annual_Report_2026.pdf');
    // Cover + 12-month table + at least 12 individual monthly sections = >= 14 pages
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(14);

    const rawBytes = doc.output('arraybuffer');
    expect(rawBytes.byteLength).toBeGreaterThan(20000);

    const pdfStr = doc.output();
    expect(pdfStr).toContain('Migraine Diary');
    expect(pdfStr).toContain('Annual Medical Summary');
    expect(pdfStr).toContain(REPORT_FOOTER_TEXT);
    expect(pdfStr).toContain('January 2026');
    expect(pdfStr).toContain('December 2026');
    expect(pdfStr).toContain('Manageable Attacks [M]');
    expect(pdfStr).toContain('Moderate Attacks [MOD]');
    expect(pdfStr).toContain('Severe Attacks [SEV]');
    expect(pdfStr).toContain('Prostrating \\(VA Terms\\) [PRO]');
    expect(pdfStr).not.toContain('Mild Attacks');
    expect(pdfStr).not.toContain('Completely Prostrating');
    expect(pdfStr).toContain('Clinician & Examiner Quick-Review');
    expect(pdfStr).toContain('One-Glance Chronological Attack Log');
  });

  it('generates Last 3 Months and Last 6 Months medical summary PDFs', () => {
    const demo = buildDemoDataset(2026);
    const settings = createDefaultSettings();
    const r3 = generatePdfReport(demo.attacks, demo.checkIns, settings, {
      type: 'last_3_months',
      year: 2026,
      monthIndex0: 11,
      includePatientInfo: true,
      includeCharts: true,
      includeCalendar: true,
      includeRemarks: true,
      includeProstrating: true,
      includeRecovery: true,
      includeFunctional: true,
    });
    expect(r3.filename).toContain('Last_3_Months');
    expect(r3.doc.getNumberOfPages()).toBeGreaterThanOrEqual(4);
    expect(r3.doc.output()).toContain('Last 3 Months Report');

    const r6 = generatePdfReport(demo.attacks, demo.checkIns, settings, {
      type: 'last_6_months',
      year: 2026,
      monthIndex0: 11,
      includePatientInfo: true,
      includeCharts: true,
      includeCalendar: true,
      includeRemarks: true,
      includeProstrating: true,
      includeRecovery: true,
      includeFunctional: true,
    });
    expect(r6.filename).toContain('Last_6_Months');
    expect(r6.doc.getNumberOfPages()).toBeGreaterThanOrEqual(7);
    expect(r6.doc.output()).toContain('Last 6 Months Report');
  });

  it('generates monthly PDF report with calendar and remarks', () => {
    const demo = buildDemoDataset(2026);
    const settings = createDefaultSettings();
    const { doc, filename } = generatePdfReport(demo.attacks, demo.checkIns, settings, {
      type: 'monthly_full',
      year: 2026,
      monthIndex0: 3, // April
      includePatientInfo: true,
      includeCharts: true,
      includeCalendar: true,
      includeRemarks: true,
      includeProstrating: true,
      includeRecovery: true,
      includeFunctional: true,
    });
    expect(filename).toBe('Migraine_Diary_April_2026.pdf');
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    expect(doc.output()).toContain('April 2026');
  });
});
