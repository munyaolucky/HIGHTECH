export interface TranscriptTemplateDefinition {
  id: string;
  name: string;
  orientation: 'portrait';
  pageSize: 'a4';
  institutionName: string;
  institutionSubtitle: string;
  addressLine: string;
  primaryHex: string;
  accentHex: string;
  interimWatermark: string;
  finalBanner: string;
  footerNotice: string;
  signatories: Array<{ title: string; label: string }>;
}

export const DEFAULT_TRANSCRIPT_TEMPLATE: TranscriptTemplateDefinition = {
  id: 'tpl-hitech-transcript-a4',
  name: 'HIGHTECH Official Academic Transcript (A4 Portrait)',
  orientation: 'portrait',
  pageSize: 'a4',
  institutionName: 'HIGHTECH COLLEGE',
  institutionSubtitle: 'Office of the Academic Registrar · Official Academic Record',
  addressLine: 'Nairobi, Kenya · P.O. Box 00100 · registry@hitech.ac.ke',
  primaryHex: '#102D50',
  accentHex: '#1769AA',
  interimWatermark: 'INTERIM STATEMENT OF RESULTS — NOT A FINAL TRANSCRIPT',
  finalBanner: 'OFFICIAL FINAL ACADEMIC TRANSCRIPT',
  footerNotice:
    'Any alteration renders this transcript invalid. Verify authenticity by scanning the embedded QR code at the HIGHTECH COLLEGE Verification Registry.',
  signatories: [
    { title: 'Academic Registrar', label: 'Registrar (Academic Affairs)' },
    { title: 'Examinations Officer', label: 'Verified & Compiled By' },
  ],
};
