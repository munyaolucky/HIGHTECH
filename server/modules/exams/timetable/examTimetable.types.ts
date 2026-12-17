export type ExamDeliveryMode = 'WRITTEN_HALL' | 'CBT_LAB';

export type ExamBodyCode =
  | 'HIGHTECH INTERNAL'
  | 'TVET CDACC'
  | 'KNEC'
  | 'KASNEB'
  | 'NITA';

export interface ExamVenue {
  id: string;
  code: string;
  name: string;
  campusId: string;
  campusName: string;
  venueType: ExamDeliveryMode;
  capacity: number;
  active: boolean;
}

export interface ExamTimeSlot {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface ExamCourseUnitCatalogItem {
  unitCode: string;
  unitTitle: string;
  departmentName: string;
  examBody: ExamBodyCode;
  deliveryMode: ExamDeliveryMode;
  durationMinutes: number;
}

export interface ExamCourseRegistration {
  id: string;
  studentRegNo: string;
  studentName: string;
  programmeName: string;
  campusId: string;
  campusName: string;
  academicPeriodId: string;
  unitCode: string;
  unitTitle: string;
  departmentName: string;
  examBody: ExamBodyCode;
  deliveryMode: ExamDeliveryMode;
  durationMinutes: number;
  source: 'POSTGRES_SIS' | 'STORE_SEED' | 'MANUAL';
}

export interface ExamTimetableGenerationConfig {
  title: string;
  academicPeriodId: string;
  startDate: string;
  endDate: string;
  campusId: string; // 'ALL' or specific campusId
  deliveryFilter: 'BOTH' | ExamDeliveryMode;
  examBodyFilter: 'ALL' | ExamBodyCode;
  maxExamsPerStudentPerDay: number;
  allowRelaxDailyCap: boolean;
  excludeWeekends: boolean;
  timeSlots: ExamTimeSlot[];
}

export interface ExamCandidateAttendanceRecord {
  studentRegNo: string;
  status: 'EXPECTED' | 'CHECKED_IN' | 'ABSENT';
  idVerified: boolean;
  checkedInAt?: string | null;
  checkedInById?: string | null;
  checkedInByName?: string | null;
  scriptCollected: boolean;
  scriptCollectedAt?: string | null;
  scriptCollectedByName?: string | null;
  note?: string | null;
}

export interface ScheduledExamPaper {
  id: string;
  unitKey: string;
  unitCode: string;
  unitTitle: string;
  departmentName: string;
  examBody: ExamBodyCode;
  deliveryMode: ExamDeliveryMode;
  campusId: string;
  campusName: string;
  examDate: string;
  slotId: string;
  slotLabel: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  venueId: string;
  venueName: string;
  venueCapacity: number;
  invigilatorId: string;
  invigilatorName: string;
  invigilatorRole: string;
  registeredCount: number;
  studentRegNos: string[];
  occupancyPct: number;
  softCapRelaxed: boolean;
  attendanceRecords?: ExamCandidateAttendanceRecord[];
  scriptsCollectedAt?: string | null;
  scriptsCollectedByName?: string | null;
}

export interface UnscheduledPaperIssue {
  unitKey: string;
  unitCode: string;
  unitTitle: string;
  campusName: string;
  deliveryMode: ExamDeliveryMode;
  registeredCount: number;
  reason: string;
  conflictingUnitCodes: string[];
}

export interface DailyScheduleSummary {
  examDate: string;
  sessionsCount: number;
  totalCandidates: number;
  totalVenueCapacity: number;
  utilizationPct: number;
}

export interface TimetableAuditSummary {
  totalUnitsEvaluated: number;
  scheduledUnitsCount: number;
  unscheduledUnitsCount: number;
  totalRegistrationsCovered: number;
  uniqueStudentsCovered: number;
  studentConflictsDetected: number;
  venueConflictsDetected: number;
  invigilatorConflictsDetected: number;
  averageRoomUtilizationPct: number;
  softCapRelaxedCount: number;
  dailyLoad: DailyScheduleSummary[];
  conflictGraphEdges: number;
}

export interface ExamTimetableRun {
  id: string;
  reference: string;
  title: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  config: ExamTimetableGenerationConfig;
  sessions: ScheduledExamPaper[];
  unscheduledIssues: UnscheduledPaperIssue[];
  audit: TimetableAuditSummary;
  generatedById: string;
  generatedByName: string;
  generatedAt: string;
  publishedById?: string | null;
  publishedByName?: string | null;
  publishedAt?: string | null;
}

export interface ExamTimetableModuleState {
  venues: ExamVenue[];
  manualRegistrations: ExamCourseRegistration[];
  runs: ExamTimetableRun[];
  auditLogs: {
    id: string;
    timestampIso: string;
    actorId: string;
    actorName: string;
    action: string;
    detail: string;
  }[];
}
