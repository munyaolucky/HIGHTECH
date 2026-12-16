export const DEFAULT_INSTITUTION_CODE = 'HTC';

export function sanitizeProgrammeCode(raw: string | undefined | null): string {
  const cleaned = String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
  return cleaned || 'GEN';
}

export function sanitizeInstitutionCode(raw: string | undefined | null): string {
  const cleaned = String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 6);
  return cleaned || DEFAULT_INSTITUTION_CODE;
}

/**
 * Formats an authoritative certificate serial number: HTC/YYYY/PROG/NNNNNN.
 * The sequence number MUST be obtained atomically from `certificate_number_sequences`.
 */
export function formatCertificateNumber(params: {
  institutionCode?: string;
  academicYear: number;
  programmeCode: string;
  sequence: number;
}): string {
  const inst = sanitizeInstitutionCode(params.institutionCode);
  const year = Math.min(2099, Math.max(2000, Math.floor(params.academicYear)));
  const prog = sanitizeProgrammeCode(params.programmeCode);
  const seq = Math.max(1, Math.floor(params.sequence));
  return `${inst}/${year}/${prog}/${String(seq).padStart(6, '0')}`;
}

export function isValidCertificateNumberFormat(value: string): boolean {
  return /^[A-Z]{2,6}\/\d{4}\/[A-Z0-9]{2,10}\/\d{6,}$/.test(value.trim());
}
