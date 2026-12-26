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

const commonOpts = {
  year: 2026,
  includePatientInfo: true,
  includeCharts: true,
  includeCalendar: true,
  includeRemarks: true,
  includeProstrating: true,
  includeRecovery: true,
  includeFunctional: true,
};

// 1. Sample Annual Medical Summary PDF
const annual = generatePdfReport(demo.attacks, demo.checkIns, settings, {
  ...commonOpts,
  type: 'annual_full',
  monthIndex0: 0,
});
const annualBuf = Buffer.from(annual.doc.output('arraybuffer'));
fs.writeFileSync(path.join(outDir, 'Sample_Migraine_Diary_Annual_Report_2026.pdf'), annualBuf);
console.log(`Generated Annual PDF: ${annual.doc.getNumberOfPages()} pages, ${annualBuf.length} bytes`);

// 2. Sample Last 3 Months PDF (Oct–Dec 2026)
const r3 = generatePdfReport(demo.attacks, demo.checkIns, settings, {
  ...commonOpts,
  type: 'last_3_months',
  monthIndex0: 11,
});
const r3Buf = Buffer.from(r3.doc.output('arraybuffer'));
fs.writeFileSync(path.join(outDir, 'Sample_Migraine_Diary_Last_3_Months_2026.pdf'), r3Buf);
console.log(`Generated Last 3 Months PDF: ${r3.doc.getNumberOfPages()} pages, ${r3Buf.length} bytes`);

// 3. Sample Last 6 Months PDF (Jul–Dec 2026)
const r6 = generatePdfReport(demo.attacks, demo.checkIns, settings, {
  ...commonOpts,
  type: 'last_6_months',
  monthIndex0: 11,
});
const r6Buf = Buffer.from(r6.doc.output('arraybuffer'));
fs.writeFileSync(path.join(outDir, 'Sample_Migraine_Diary_Last_6_Months_2026.pdf'), r6Buf);
console.log(`Generated Last 6 Months PDF: ${r6.doc.getNumberOfPages()} pages, ${r6Buf.length} bytes`);

// 4. Sample Monthly PDF (April 2026)
const monthly = generatePdfReport(demo.attacks, demo.checkIns, settings, {
  ...commonOpts,
  type: 'monthly_full',
  monthIndex0: 3,
});
const monthlyBuf = Buffer.from(monthly.doc.output('arraybuffer'));
fs.writeFileSync(path.join(outDir, 'Sample_Migraine_Diary_April_2026.pdf'), monthlyBuf);
console.log(`Generated Monthly PDF: ${monthly.doc.getNumberOfPages()} pages, ${monthlyBuf.length} bytes`);

// 5. Sample CSV export
const csv = buildAttacksCsv(demo.attacks, settings.dateFormat, settings.timeFormat);
fs.writeFileSync(path.join(outDir, 'Sample_Migraine_Diary_Export_2026.csv'), csv, 'utf8');
console.log(`Generated Sample CSV: ${csv.length} bytes`);
