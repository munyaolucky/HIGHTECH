export type ParentLinkStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'REVOKED';

export type GuardianRelationship =
  | 'PARENT'
  | 'MOTHER'
  | 'FATHER'
  | 'GUARDIAN'
  | 'SPONSOR';

export interface ParentLinkPermissions {
  viewProfile: boolean;
  viewAttendance: boolean;
  viewAcademicProgress: boolean;
  viewResults: boolean;
  viewFees: boolean;
  makePayments: boolean;
  receiveNotifications: boolean;
}

export interface ParentLinkRequestRecord {
  id: string;
  parentUserId: string;
  parentName: string;
  parentEmail: string;
  studentRegistrationNumber: string;
  studentKey: string | null;
  studentName: string | null;
  relationship: GuardianRelationship;
  notes?: string;
  status: ParentLinkStatus;
  permissions: ParentLinkPermissions;
  reviewedById?: string;
  reviewedByName?: string;
  reviewNotes?: string;
  requestedAt: string;
  reviewedAt?: string;
  revokedAt?: string;
}

export interface ParentPortalStoreSlice {
  linkRequests: ParentLinkRequestRecord[];
}

export function ensureParentPortalSlice(store: {
  parentPortal?: ParentPortalStoreSlice;
}): ParentPortalStoreSlice {
  if (!store.parentPortal) {
    store.parentPortal = {
      linkRequests: [],
    };
  }
  return store.parentPortal;
}
