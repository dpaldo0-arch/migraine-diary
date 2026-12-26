import fs from 'node:fs';
import path from 'node:path';
import { buildDemoDataset } from '../src/data/demoData';
import { createDefaultSettings } from '../src/constants/defaults';
import { generatePdfReport } from '../src/utils/pdfReport';
import { buildAttacksCsv } from '../src/utils/export';

const outDir = path.resolve('release/Reports');
fs.mkdirSync(outDir, { recursive: true });

const demo = buildDemoDataset(2026);
const settings = createDefaultSettings();
settings.patientProfile.fullName = 'Alex Sample (Fictional Demo)';
settings.patientProfile.dateOfBirth = '1988-05-14';
settings.patientProfile.healthcareProvider = 'Dr. Jordan Patel, Neurology (Fictional)';

// 1. Sample Annual Medical Summary PDF
const annual = generatePdfReport(demo.attacks, demo.checkIns, settings, {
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
const annualBuf = Buffer.from(annual.doc.output('arraybuffer'));
fs.writeFileSync(path.join(outDir, 'Sample_Migraine_Diary_Annual_Report_2026.pdf'), annualBuf);
console.log(`Generated Sample Annual PDF: ${annual.doc.getNumberOfPages()} pages, ${annualBuf.length} bytes`);

// 2. Sample Monthly PDF (April 2026 — includes severe completely prostrating attack!)
const monthly = generatePdfReport(demo.attacks, demo.checkIns, settings, {
  type: 'monthly_full',
  year: 2026,
  monthIndex0: 3,
  includePatientInfo: true,
  includeCharts: true,
  includeCalendar: true,
  includeRemarks: true,
  includeProstrating: true,
  includeRecovery: true,
  includeFunctional: true,
});
const monthlyBuf = Buffer.from(monthly.doc.output('arraybuffer'));
fs.writeFileSync(path.join(outDir, 'Sample_Migraine_Diary_April_2026.pdf'), monthlyBuf);
console.log(`Generated Sample Monthly PDF: ${monthly.doc.getNumberOfPages()} pages, ${monthlyBuf.length} bytes`);

// 3. Sample CSV export
const csv = buildAttacksCsv(demo.attacks, settings.dateFormat, settings.timeFormat);
fs.writeFileSync(path.join(outDir, 'Sample_Migraine_Diary_Export_2026.csv'), csv, 'utf8');
console.log(`Generated Sample CSV: ${csv.length} bytes`);
