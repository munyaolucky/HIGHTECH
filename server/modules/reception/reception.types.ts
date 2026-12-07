export type ReceptionDepartment =
  | 'ADMISSIONS'
  | 'REGISTRAR'
  | 'FINANCE'
  | 'HR'
  | 'STUDENT_AFFAIRS'
  | 'PRINCIPALS_OFFICE'
  | 'GENERAL';

export type ReceptionVisitorStatus = 'CHECKED_IN' | 'CHECKED_OUT';

export type ReceptionEnquirerType =
  | 'PROSPECTIVE_STUDENT'
  | 'CURRENT_STUDENT'
  | 'PARENT'
  | 'ALUMNI'
  | 'STAFF'
  | 'SUPPLIER'
  | 'GOVERNMENT'
  | 'GENERAL_PUBLIC';

export type ReceptionEnquiryChannel = 'WALK_IN' | 'PHONE' | 'EMAIL' | 'WEBSITE';

export type ReceptionEnquiryCategory =
  | 'ADMISSIONS'
  | 'COURSES'
  | 'FEES_FINANCE'
  | 'EXAMS'
  | 'REGISTRAR'
  | 'HR'
  | 'HOSTELS'
  | 'GENERAL';

export type ReceptionEnquiryStatus = 'PENDING' | 'IN_PROGRESS' | 'FORWARDED' | 'RESOLVED';

export type ReceptionAppointmentStatus = 'EXPECTED' | 'CHECKED_IN' | 'CANCELLED' | 'NO_SHOW';

export type ReceptionBlacklistSeverity = 'RESTRICTED' | 'BLACKLISTED';

export interface ReceptionVisitorRecord {
  id: string;
  badgeNumber: string;
  qrToken: string;
  visitorName: string;
  phone: string;
  idNumber: string;
  organization: string;
  purpose: string;
  hostName: string;
  hostDepartment: ReceptionDepartment;
  appointmentId?: string;
  campus: string;
  status: ReceptionVisitorStatus;
  checkedInAt: string;
  checkedOutAt?: string;
  blacklistAlertTriggered?: boolean;
  overrideReason?: string;
  hostNotifiedAt?: string;
  registeredByName: string;
}

export interface ReceptionEnquiryRecord {
  id: string;
  reference: string;
  enquirerName: string;
  enquirerType: ReceptionEnquirerType;
  phone: string;
  email?: string;
  channel: ReceptionEnquiryChannel;
  category: ReceptionEnquiryCategory;
  routedDepartment: ReceptionDepartment;
  subject: string;
  details: string;
  priority: 'NORMAL' | 'URGENT';
  status: ReceptionEnquiryStatus;
  resolutionNote?: string;
  handledByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReceptionAppointmentRecord {
  id: string;
  reference: string;
  visitorName: string;
  phone: string;
  organization?: string;
  purpose: string;
  hostName: string;
  hostDepartment: ReceptionDepartment;
  scheduledForIso: string;
  status: ReceptionAppointmentStatus;
  verificationCode: string;
  visitorRecordId?: string;
  createdAt: string;
}

export interface ReceptionBlacklistRecord {
  id: string;
  fullName: string;
  phone?: string;
  idNumber?: string;
  reason: string;
  severity: ReceptionBlacklistSeverity;
  addedByName: string;
  createdAt: string;
  active: boolean;
}

export interface ReceptionAuditLogRecord {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface ReceptionOfficeState {
  visitors: ReceptionVisitorRecord[];
  enquiries: ReceptionEnquiryRecord[];
  appointments: ReceptionAppointmentRecord[];
  blacklist: ReceptionBlacklistRecord[];
  auditLogs: ReceptionAuditLogRecord[];
}
