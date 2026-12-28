export type StudentLifecycleStatus =
  | 'ADMITTED'
  | 'ACTIVE'
  | 'DEFERRED'
  | 'SUSPENDED'
  | 'WITHDRAWN'
  | 'COMPLETED'
  | 'GRADUATED';

export type LifecycleActionType =
  | 'DEFER'
  | 'RESUME'
  | 'SUSPEND'
  | 'REINSTATE'
  | 'WITHDRAW'
  | 'COMPLETE';

export interface SisLifecycleRequestRecord {
  id: string;
  studentKey: string;
  registrationNumber: string;
  studentName: string;
  campusId: string;
  action: LifecycleActionType;
  fromStatus: StudentLifecycleStatus;
  toStatus: StudentLifecycleStatus;
  reason: string;
  expectedReturnDate?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedById: string;
  requestedByName: string;
  reviewedById?: string;
  reviewedByName?: string;
  reviewNotes?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface SisStatusHistoryRecord {
  id: string;
  studentKey: string;
  registrationNumber: string;
  previousStatus: StudentLifecycleStatus | null;
  newStatus: StudentLifecycleStatus;
  action: LifecycleActionType | 'INITIAL';
  reason: string;
  actorId: string;
  actorName: string;
  requestId?: string;
  effectiveAt: string;
}

export interface SisTransferRequestRecord {
  id: string;
  studentKey: string;
  registrationNumber: string;
  studentName: string;
  fromCampusId: string;
  fromProgrammeId: string;
  fromProgrammeName: string;
  fromIntake: string;
  toCampusId: string;
  toProgrammeId: string;
  toProgrammeName: string;
  toIntake: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedById: string;
  requestedByName: string;
  reviewedById?: string;
  reviewedByName?: string;
  reviewNotes?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface SisTransferHistoryRecord {
  id: string;
  studentKey: string;
  previousRegistrationNumber: string;
  registrationNumber: string;
  fromCampusId: string;
  toCampusId: string;
  fromProgrammeId: string;
  fromProgrammeName: string;
  toProgrammeId: string;
  toProgrammeName: string;
  fromIntake: string;
  toIntake: string;
  reason: string;
  approvedById: string;
  approvedByName: string;
  transferRequestId: string;
  transferredAt: string;
}

export interface SisIdCardRecord {
  id: string;
  cardNumber: string;
  studentKey: string;
  registrationNumber: string;
  studentName: string;
  programmeName: string;
  campusId: string;
  campusName: string;
  verificationToken: string;
  status: 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  issuedAt: string;
  expiresAt: string;
  issuedById: string;
  issuedByName: string;
  revokedAt?: string;
  revokedById?: string;
  revokeReason?: string;
}

export interface SisImportBatchRecord {
  batchId: string;
  importedById: string;
  importedByName: string;
  totalRows: number;
  createdCount: number;
  skippedCount: number;
  errorCount: number;
  createdAt: string;
}

export interface SisStudentOverrideRecord {
  studentKey: string;
  registrationNumber: string;
  fullName?: string;
  status: StudentLifecycleStatus;
  phoneNumber?: string;
  email?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  campusId: string;
  programmeId: string;
  programmeName: string;
  intake: string;
  updatedAt: string;
}

export interface SisAuditEntryRecord {
  id: string;
  studentKey?: string;
  registrationNumber?: string;
  campusId?: string;
  action: string;
  detail: string;
  actorId: string;
  actorName: string;
  createdAt: string;
}

export interface SisManagementStoreSlice {
  lifecycleRequests: SisLifecycleRequestRecord[];
  statusHistory: SisStatusHistoryRecord[];
  transferRequests: SisTransferRequestRecord[];
  transferHistory: SisTransferHistoryRecord[];
  idCards: SisIdCardRecord[];
  importBatches: SisImportBatchRecord[];
  studentOverrides: Record<string, SisStudentOverrideRecord>;
  auditLogs: SisAuditEntryRecord[];
}

export interface PublicIdCardVerification {
  valid: boolean;
  status: 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  college: string;
  fullName: string;
  programmeName: string;
  campusName: string;
  cardNumber: string;
  expiresAt: string;
}

export function ensureSisSlice(store: { sisManagement?: SisManagementStoreSlice }): SisManagementStoreSlice {
  if (!store.sisManagement) {
    store.sisManagement = {
      lifecycleRequests: [],
      statusHistory: [],
      transferRequests: [],
      transferHistory: [],
      idCards: [],
      importBatches: [],
      studentOverrides: {},
      auditLogs: [],
    };
  }
  return store.sisManagement;
}
