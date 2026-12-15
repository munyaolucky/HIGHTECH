export type SecuritySeverity = 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type SecurityEventType =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILURE'
  | 'MFA_FAILURE'
  | 'PASSWORD_CHANGED'
  | 'PASSWORD_CHANGE_FAILED'
  | 'SESSION_REVOKED'
  | 'PERMISSION_CHANGED'
  | 'SENSITIVE_DATA_EXPORT'
  | 'UNAUTHORISED_ACCESS'
  | 'PAYMENT_SECURITY_EVENT'
  | 'EXAM_SECURITY_EVENT'
  | 'BACKUP_FAILURE'
  | 'RESTORE_FAILURE'
  | 'SYSTEM_CONFIGURATION_CHANGED'
  | 'DEVICE_REVOKED'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_REACTIVATED'
  | 'PRIVILEGE_ESCALATION_ATTEMPT'
  | 'BRUTE_FORCE_DETECTED'
  | 'ANOMALOUS_ACCESS_PATTERN'
  | 'FIRST_LOGIN_PASSWORD_CHANGED';

export type IncidentStatus = 'OPEN' | 'INVESTIGATING' | 'CONTAINED' | 'RESOLVED' | 'CLOSED';

export interface SecurityEventInput {
  eventType: SecurityEventType;
  severity: SecuritySeverity;
  actorUserId?: number | null;
  targetUserId?: number | null;
  resourceType?: string;
  resourceId?: string;
  requestId?: string;
  description: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export interface SecurityEventRecord {
  id: string;
  eventType: SecurityEventType;
  severity: SecuritySeverity;
  actorUserId: number | null;
  targetUserId: number | null;
  resourceType: string | null;
  resourceId: string | null;
  requestId: string | null;
  description: string;
  metadata: Record<string, unknown>;
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
}

export interface SecurityIncidentInput {
  title: string;
  description: string;
  severity: SecuritySeverity;
  eventIds?: string[];
  reportedById: number | null;
  reportedByName: string;
  assignedToId?: number | null;
  assignedToName?: string;
}

export interface SecurityIncidentRecord {
  id: string;
  title: string;
  description: string;
  severity: SecuritySeverity;
  status: IncidentStatus;
  eventIds: string[];
  assignedToId: number | null;
  assignedToName: string | null;
  reportedById: number | null;
  reportedByName: string;
  containmentActions: string[];
  resolutionSummary: string | null;
  resolvedById: number | null;
  resolvedByName: string | null;
  resolvedAt: Date | null;
  closedById: number | null;
  closedByName: string | null;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SecurityIncidentTimelineRecord {
  id: string;
  incidentId: string;
  actorId: number | null;
  actorName: string;
  action: string;
  detail: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export type BackupType = 'FULL' | 'INCREMENTAL' | 'DIFFERENTIAL' | 'LOGICAL' | 'CONFIG_ONLY';
export type BackupStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'VERIFIED' | 'EXPIRED';
export type StorageLocation = 'LOCAL' | 'CLOUD_SQL' | 'S3' | 'GCS' | 'AZURE_BLOB';
export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'FAILED';

export interface BackupRecordInput {
  backupType: BackupType;
  storageLocation: StorageLocation;
  filePath: string;
  fileSizeBytes?: number;
  checksumSha256?: string;
  tablesIncluded?: string[];
  initiatedById: number | null;
  initiatedByName: string;
  retentionDays?: number;
}

export interface BackupRecord {
  id: string;
  backupType: BackupType;
  status: BackupStatus;
  storageLocation: StorageLocation;
  filePath: string;
  fileSizeBytes: number;
  checksumSha256: string | null;
  tablesIncluded: string[];
  startedAt: Date;
  completedAt: Date | null;
  expiresAt: Date | null;
  initiatedById: number | null;
  initiatedByName: string;
  errorMessage: string | null;
  verificationStatus: VerificationStatus;
  verifiedAt: Date | null;
  verifiedById: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BackupScheduleInput {
  name: string;
  backupType: BackupType;
  cronExpression: string;
  storageLocation: StorageLocation;
  retentionDays?: number;
  tablesIncluded?: string[];
  createdById: number | null;
  createdByName: string;
}

export interface BackupSchedule {
  id: string;
  name: string;
  backupType: BackupType;
  cronExpression: string;
  storageLocation: StorageLocation;
  retentionDays: number;
  tablesIncluded: string[];
  isActive: boolean;
  lastRunAt: Date | null;
  nextRunAt: Date | null;
  lastRunStatus: 'COMPLETED' | 'FAILED' | null;
  createdById: number | null;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}

export type RestoreType = 'FULL' | 'PARTIAL' | 'POINT_IN_TIME' | 'TABLE_LEVEL';
export type RestoreStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'VALIDATED';

export interface RestoreRecordInput {
  backupRecordId: string;
  restoreType: RestoreType;
  targetTables?: string[];
  pointInTime?: Date;
  initiatedById: number | null;
  initiatedByName: string;
}

export interface RestoreRecord {
  id: string;
  backupRecordId: string;
  status: RestoreStatus;
  restoreType: RestoreType;
  targetTables: string[];
  pointInTime: Date | null;
  startedAt: Date;
  completedAt: Date | null;
  initiatedById: number | null;
  initiatedByName: string;
  validatedById: number | null;
  validatedByName: string | null;
  validatedAt: Date | null;
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DisasterRecoveryPlanInput {
  name: string;
  description: string;
  rpoMinutes?: number;
  rtoMinutes?: number;
  triggerConditions?: string[];
  recoverySteps?: Array<{ step: number; action: string; responsibleRole: string; estimatedMinutes: number }>;
  contacts?: Array<{ role: string; name: string; phone: string; email: string }>;
  createdById: number | null;
  createdByName: string;
}

export interface DisasterRecoveryPlan {
  id: string;
  name: string;
  description: string;
  rpoMinutes: number;
  rtoMinutes: number;
  triggerConditions: string[];
  recoverySteps: Array<{ step: number; action: string; responsibleRole: string; estimatedMinutes: number }>;
  contacts: Array<{ role: string; name: string; phone: string; email: string }>;
  lastTestedAt: Date | null;
  lastTestedById: number | null;
  lastTestedByName: string | null;
  testResult: 'PASSED' | 'FAILED' | 'PARTIAL' | null;
  testNotes: string | null;
  isActive: boolean;
  createdById: number | null;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}

export type ComplianceFramework = 'ODPC' | 'PCI_DSS' | 'ISO_27001' | 'TVETA' | 'INTERNAL';
export type PolicyStatus = 'DRAFT' | 'ACTIVE' | 'SUPERSEDED' | 'ARCHIVED';

export interface CompliancePolicyInput {
  code: string;
  name: string;
  description: string;
  framework: ComplianceFramework;
  version?: string;
  effectiveDate?: Date;
  reviewDate?: Date;
  requirements?: Array<{ id: string; title: string; description: string; controlType: string; mandatory: boolean }>;
  ownerRole: string;
  ownerId?: number | null;
  createdById: number | null;
  createdByName: string;
}

export interface CompliancePolicy {
  id: string;
  code: string;
  name: string;
  description: string;
  framework: ComplianceFramework;
  version: string;
  status: PolicyStatus;
  effectiveDate: Date | null;
  reviewDate: Date | null;
  requirements: Array<{ id: string; title: string; description: string; controlType: string; mandatory: boolean }>;
  ownerRole: string;
  ownerId: number | null;
  createdById: number | null;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}

export type AssessmentStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';

export interface ComplianceAssessmentInput {
  policyId: string;
  assessedById: number | null;
  assessedByName: string;
  assessedAt: Date;
  findings?: Array<{ requirementId: string; status: 'COMPLIANT' | 'NON_COMPLIANT' | 'PARTIAL' | 'NOT_APPLICABLE'; evidence: string; remediation?: string }>;
  nextAssessmentDue?: Date;
}

export interface ComplianceAssessment {
  id: string;
  policyId: string;
  status: AssessmentStatus;
  score: number | null;
  findings: Array<{ requirementId: string; status: 'COMPLIANT' | 'NON_COMPLIANT' | 'PARTIAL' | 'NOT_APPLICABLE'; evidence: string; remediation?: string }>;
  assessedById: number | null;
  assessedByName: string;
  assessedAt: Date;
  nextAssessmentDue: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type ConfigDataType = 'STRING' | 'NUMBER' | 'BOOLEAN' | 'JSON' | 'ARRAY';
export type ConfigCategory = 'AUTHENTICATION' | 'SESSION' | 'PASSWORD' | 'MFA' | 'BACKUP' | 'ENCRYPTION' | 'API' | 'DEVICE' | 'AUDIT';

export interface SecurityConfigurationInput {
  configKey: string;
  configValue: string;
  dataType?: ConfigDataType;
  description: string;
  category: ConfigCategory;
  isEditable?: boolean;
  requiresRestart?: boolean;
  updatedById?: number | null;
  updatedByName?: string;
}

export interface SecurityConfiguration {
  id: string;
  configKey: string;
  configValue: string;
  dataType: ConfigDataType;
  description: string;
  category: ConfigCategory;
  isEditable: boolean;
  requiresRestart: boolean;
  updatedById: number | null;
  updatedByName: string | null;
  updatedAt: Date;
  createdAt: Date;
}

export interface SecurityDashboardStats {
  totalEvents24h: number;
  criticalEvents24h: number;
  openIncidents: number;
  investigatingIncidents: number;
  failedBackups7d: number;
  lastBackupAt: Date | null;
  lastBackupStatus: BackupStatus | null;
  activeSchedules: number;
  configChanges24h: number;
  topEventTypes: Array<{ eventType: SecurityEventType; count: number }>;
  severityBreakdown: Record<SecuritySeverity, number>;
}

export interface SecurityEventFilters {
  eventType?: SecurityEventType;
  severity?: SecuritySeverity;
  actorUserId?: number;
  targetUserId?: number;
  resourceType?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

export interface SecurityIncidentFilters {
  status?: IncidentStatus;
  severity?: SecuritySeverity;
  assignedToId?: number;
  reportedById?: number;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

export interface BackupFilters {
  backupType?: BackupType;
  status?: BackupStatus;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}