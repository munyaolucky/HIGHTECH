export type QrCodeType =
  | 'STUDENT_ID'
  | 'STAFF_ID'
  | 'CLASS_ATTENDANCE'
  | 'EXAMINATION'
  | 'EVENT'
  | 'LIBRARY'
  | 'DOCUMENT_VERIFICATION'
  | 'ASSET';

export type QrCodeStatus = 'ACTIVE' | 'REVOKED' | 'EXPIRED';

export type QrScanStatus =
  | 'SUCCESS'
  | 'DUPLICATE'
  | 'INVALID'
  | 'EXPIRED'
  | 'REVOKED'
  | 'UNAUTHORIZED';

export interface QrCodeRecord {
  id: string;
  code: string;
  type: QrCodeType;
  status: QrCodeStatus;
  tokenHash: string;
  ownerUserId: string | null;
  ownerLabel: string | null;
  referenceId: string | null;
  referenceType: string | null;
  label: string;
  metadataJson: Record<string, string | number | boolean | null>;
  expiresAt: string | null;
  revokedAt: string | null;
  revokedById: string | null;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  lastScannedAt: string | null;
}

export interface QrScanLogRecord {
  id: string;
  qrCodeId: string | null;
  code: string | null;
  type: QrCodeType | 'UNKNOWN';
  scannedById: string;
  scannedByName: string;
  scannedByRole: string;
  purpose: string;
  status: QrScanStatus;
  ipAddress: string | null;
  deviceInfo: string | null;
  detail: string;
  metadataJson: Record<string, unknown>;
  scannedAt: string;
}

export interface QrActor {
  id: string;
  name: string;
  role: string;
  permissions: string[];
  registrationNumber?: string | null;
  isStudent: boolean;
}
