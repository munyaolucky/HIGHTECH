import type { CertificateType } from './certificate.types';

export interface CertificateTemplateDefinition {
  id: string;
  name: string;
  orientation: 'landscape' | 'portrait';
  pageSize: 'a4';
  supportedTypes: readonly CertificateType[];
  headerTitle: string;
  subtitle: string;
  accentHex: string;
  primaryHex: string;
  signatories: Array<{ title: string; label: string }>;
  conferralStatement: string;
}

export const DEFAULT_CERTIFICATE_TEMPLATES: readonly CertificateTemplateDefinition[] = [
  {
    id: 'tpl-hitech-diploma-a4',
    name: 'HIGHTECH Official Diploma & Higher Diploma (A4 Landscape)',
    orientation: 'landscape',
    pageSize: 'a4',
    supportedTypes: ['DIPLOMA', 'HIGHER_DIPLOMA'],
    headerTitle: 'HIGHTECH COLLEGE',
    subtitle: 'Academic Board & Office of the Registrar',
    primaryHex: '#102D50',
    accentHex: '#E8B44A',
    conferralStatement:
      'Having satisfied all prescribed academic, practical, and examination requirements, the Academic Board hereby confers the qualification of',
    signatories: [
      { title: 'College Principal', label: 'Presiding Officer' },
      { title: 'Academic Registrar', label: 'Custodian of Academic Records' },
    ],
  },
  {
    id: 'tpl-hitech-certificate-a4',
    name: 'HIGHTECH Academic & Technical Certificate (A4 Landscape)',
    orientation: 'landscape',
    pageSize: 'a4',
    supportedTypes: [
      'ACADEMIC_CERTIFICATE',
      'TECHNICAL_CERTIFICATE',
      'PROFESSIONAL_CERTIFICATE',
    ],
    headerTitle: 'HIGHTECH COLLEGE',
    subtitle: 'School of Professional & Technical Studies',
    primaryHex: '#102D50',
    accentHex: '#1769AA',
    conferralStatement:
      'This is to certify that the named candidate has successfully completed the approved programme of study and is hereby awarded',
    signatories: [
      { title: 'College Principal', label: 'Principal' },
      { title: 'Academic Registrar', label: 'Registrar' },
    ],
  },
  {
    id: 'tpl-hitech-short-award-a4',
    name: 'HIGHTECH Short Course & Achievement Award (A4 Landscape)',
    orientation: 'landscape',
    pageSize: 'a4',
    supportedTypes: [
      'SHORT_COURSE_CERTIFICATE',
      'ACHIEVEMENT_AWARD',
      'PARTICIPATION_CERTIFICATE',
    ],
    headerTitle: 'HIGHTECH COLLEGE',
    subtitle: 'Centre for Continuing Education & Innovation',
    primaryHex: '#102D50',
    accentHex: '#B83232',
    conferralStatement:
      'In recognition of verified completion and active participation, HIGHTECH COLLEGE awards this credential in',
    signatories: [
      { title: 'Director of Academic Affairs', label: 'Academic Affairs' },
      { title: 'Academic Registrar', label: 'Registrar' },
    ],
  },
];

export function resolveCertificateTemplate(
  templateId: string | undefined | null,
  certificateType: CertificateType
): CertificateTemplateDefinition {
  if (templateId) {
    const exact = DEFAULT_CERTIFICATE_TEMPLATES.find((t) => t.id === templateId);
    if (exact) return exact;
  }
  const byType = DEFAULT_CERTIFICATE_TEMPLATES.find((t) =>
    t.supportedTypes.includes(certificateType)
  );
  return byType ?? DEFAULT_CERTIFICATE_TEMPLATES[0];
}
