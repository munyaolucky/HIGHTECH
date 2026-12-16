import type { GraduationClearanceDepartment } from './graduation.types';

export const GRADUATION_PERMISSIONS = {
  VIEW: 'graduation.view',
  MANAGE_EVENTS: 'graduation.events.manage',
  PUBLISH_EVENTS: 'graduation.events.publish',
  VIEW_ELIGIBILITY: 'graduation.eligibility.view',
  EVALUATE_ELIGIBILITY: 'graduation.eligibility.evaluate',
  APPROVE_ELIGIBILITY: 'graduation.eligibility.approve',
  VIEW_REGISTRATIONS: 'graduation.registrations.view',
  REVIEW_REGISTRATIONS: 'graduation.registrations.review',
  CLEAR_ACADEMIC: 'graduation.clearance.academic',
  CLEAR_FINANCE: 'graduation.clearance.finance',
  CLEAR_LIBRARY: 'graduation.clearance.library',
  CLEAR_ADMINISTRATION: 'graduation.clearance.administration',
  WAIVE_CLEARANCE: 'graduation.clearance.waive',
  PUBLISH_LIST: 'graduation.list.publish',
  MANAGE_COUNTDOWNS: 'graduation.countdowns.manage',
} as const;

export type GraduationPermission =
  (typeof GRADUATION_PERMISSIONS)[keyof typeof GRADUATION_PERMISSIONS];

export const CERTIFICATE_PERMISSIONS = {
  VIEW: 'certificate.view',
  CREATE: 'certificate.create',
  SUBMIT: 'certificate.submit',
  APPROVE: 'certificate.approve',
  GENERATE: 'certificate.generate',
  ISSUE: 'certificate.issue',
  REVOKE: 'certificate.revoke',
  REPLACE: 'certificate.replace',
  DOWNLOAD: 'certificate.download',
} as const;

export type CertificatePermission =
  (typeof CERTIFICATE_PERMISSIONS)[keyof typeof CERTIFICATE_PERMISSIONS];

export const TRANSCRIPT_PERMISSIONS = {
  VIEW: 'transcript.view',
  MANAGE_GRADING: 'transcript.grading.manage',
  PREPARE: 'transcript.prepare',
  APPROVE: 'transcript.approve',
  ISSUE: 'transcript.issue',
  REVOKE: 'transcript.revoke',
  DOWNLOAD: 'transcript.download',
} as const;

export type TranscriptPermission =
  (typeof TRANSCRIPT_PERMISSIONS)[keyof typeof TRANSCRIPT_PERMISSIONS];

export const CLEARANCE_DEPARTMENT_PERMISSION: Record<
  GraduationClearanceDepartment,
  GraduationPermission
> = {
  ACADEMIC: GRADUATION_PERMISSIONS.CLEAR_ACADEMIC,
  FINANCE: GRADUATION_PERMISSIONS.CLEAR_FINANCE,
  LIBRARY: GRADUATION_PERMISSIONS.CLEAR_LIBRARY,
  ADMINISTRATION: GRADUATION_PERMISSIONS.CLEAR_ADMINISTRATION,
};

export const ALL_GRADUATION_PERMISSION_VALUES: readonly string[] = [
  ...Object.values(GRADUATION_PERMISSIONS),
  ...Object.values(CERTIFICATE_PERMISSIONS),
  ...Object.values(TRANSCRIPT_PERMISSIONS),
];
