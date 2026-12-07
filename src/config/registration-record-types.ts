import type { RegistrationRecordType } from '../types';

export const REGISTRATION_RECORD_TYPES: {
  type: RegistrationRecordType;
  label: string;
  description: string;
  sample: string;
}[] = [
  { type: 'STAFF', label: 'Staff Member', description: 'Administrative, HR, Technical & Support Staff', sample: 'HCA/STAFF/2026/001' },
  { type: 'STU', label: 'Student', description: 'Enrolled Certificate, Diploma & Degree Students', sample: 'HCA/STU/2026/001' },
  { type: 'LECT', label: 'Lecturer / Trainer', description: 'Academic Teaching Faculty & TVET Assessors', sample: 'HCA/LECT/2026/001' },
  { type: 'ADMIN', label: 'Platform Admin', description: 'Institutional Governance & System Controllers', sample: 'HCA/ADMIN/2026/001' },
  { type: 'PARENT', label: 'Parent / Guardian', description: 'Registered Parent & Sponsor Accounts', sample: 'HCA/PARENT/2026/001' },
  { type: 'APP', label: 'Applicant', description: 'Prospective Student Application Tracking', sample: 'HCA/APP/2026/001' },
  { type: 'CERT', label: 'Official Certificate', description: 'Graduation, Modular & Professional Credentials', sample: 'HCA/CERT/2026/001' },
  { type: 'LIB', label: 'Library Record', description: 'Library Member Card & Catalogue Assets', sample: 'HCA/LIB/2026/001' },
  { type: 'EXAM', label: 'Examination Candidate', description: 'KNEC/KASNEB/TVET Exam Registry Number', sample: 'HCA/EXAM/2026/001' },
  { type: 'DEPT', label: 'Departmental Unit', description: 'Academic Departments & Specialized Centres', sample: 'HCA/DEPT/2026/001' },
  { type: 'CAMP', label: 'Campus Branch', description: 'Regional Accredited Campus Identifier', sample: 'HCA/CAMP/2026/001' },
];
