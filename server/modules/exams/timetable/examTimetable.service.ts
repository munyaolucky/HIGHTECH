import crypto from 'node:crypto';
import { ne, eq } from 'drizzle-orm';
import { db, isPostgresConfigured, withPgRetry } from '../../../../src/db/index.ts';
import {
  academicRegistrations,
  studentProfiles,
} from '../../../../src/db/schema.ts';
import { getDb, saveDb } from '../../../data/store.ts';
import {
  cleanOperationalSliceIfNoDemo,
  isCleanNoDemoRuntime,
} from '../../../lib/productionDataPolicy.ts';
import {
  createBaselineCohortRegistrations,
  createExamTimetableSeed,
  DEFAULT_EXAM_TIME_SLOTS,
  UNIT_CATALOG_METADATA,
} from './examTimetable.seed.ts';
import type {
  DailyScheduleSummary,
  ExamCandidateAttendanceRecord,
  ExamBodyCode,
  ExamCourseRegistration,
  ExamDeliveryMode,
  ExamTimetableGenerationConfig,
  ExamTimetableModuleState,
  ExamTimetableRun,
  ExamTimeSlot,
  ExamVenue,
  ScheduledExamPaper,
  TimetableAuditSummary,
  UnscheduledPaperIssue,
} from './examTimetable.types.ts';

export class ExamTimetableHttpError extends Error {
  statusCode: number;
  details?: unknown;
  constructor(statusCode: number, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export interface ExamTimetableActor {
  id: string;
  name: string;
  role: string;
  canManageExams?: boolean;
}

function getModuleState(): ExamTimetableModuleState {
  const store = getDb();
  if (!store.examTimetableState) {
    store.examTimetableState = cleanOperationalSliceIfNoDemo(
      'examTimetableState',
      createExamTimetableSeed()
    );
    saveDb(store);
  }
  return store.examTimetableState;
}

function appendAudit(
  state: ExamTimetableModuleState,
  actor: ExamTimetableActor,
  action: string,
  detail: string
): void {
  state.auditLogs.unshift({
    id: `ett-aud-${crypto.randomUUID().slice(0, 8)}`,
    timestampIso: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.name,
    action,
    detail,
  });
  if (state.auditLogs.length > 250) {
    state.auditLogs.length = 250;
  }
}

function csvSafeCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${trimmed.replace(/"/g, '""')}"`;
}

function resolveRunPaper(
  state: ExamTimetableModuleState,
  runId: string,
  sessionId: string
): ScheduledExamPaper {
  const run = state.runs.find((r) => r.id === runId);
  if (!run) {
    throw new ExamTimetableHttpError(404, 'Exam timetable run not found.');
  }
  const paper = run.sessions.find((s) => s.id === sessionId);
  if (!paper) {
    throw new ExamTimetableHttpError(404, 'Scheduled exam paper not found in this run.');
  }
  return paper;
}

function assertAttendanceActor(paper: ScheduledExamPaper, actor: ExamTimetableActor): void {
  if (actor.id === paper.invigilatorId || actor.canManageExams) return;
  throw new ExamTimetableHttpError(
    403,
    'Only the assigned invigilator or an examinations manager can operate this venue attendance register.'
  );
}

function ensureAttendanceRecords(paper: ScheduledExamPaper): ExamCandidateAttendanceRecord[] {
  const existing = new Map(
    (paper.attendanceRecords ?? []).map((r) => [r.studentRegNo.toUpperCase(), r])
  );
  const records: ExamCandidateAttendanceRecord[] = paper.studentRegNos.map((regNo) => {
    const key = regNo.toUpperCase();
    return (
      existing.get(key) ?? {
        studentRegNo: key,
        status: 'EXPECTED' as const,
        idVerified: false,
        checkedInAt: null,
        checkedInById: null,
        checkedInByName: null,
        scriptCollected: false,
        scriptCollectedAt: null,
        scriptCollectedByName: null,
        note: null,
      }
    );
  });
  paper.attendanceRecords = records;
  return records;
}

function attendanceSummary(paper: ScheduledExamPaper, records: ExamCandidateAttendanceRecord[]) {
  const checkedIn = records.filter((r) => r.status === 'CHECKED_IN');
  return {
    runSessionId: paper.id,
    unitCode: paper.unitCode,
    unitTitle: paper.unitTitle,
    examDate: paper.examDate,
    startTime: paper.startTime,
    endTime: paper.endTime,
    venueName: paper.venueName,
    invigilatorName: paper.invigilatorName,
    scriptsCollectedAt: paper.scriptsCollectedAt ?? null,
    scriptsCollectedByName: paper.scriptsCollectedByName ?? null,
    counts: {
      registered: records.length,
      expected: records.filter((r) => r.status === 'EXPECTED').length,
      checkedIn: checkedIn.length,
      absent: records.filter((r) => r.status === 'ABSENT').length,
      scriptsCollected: records.filter((r) => r.scriptCollected).length,
    },
    records,
  };
}

function isTestRuntime(): boolean {
  return (
    process.env.NODE_ENV === 'test' ||
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.execArgv.some((arg) => arg.includes('test')) ||
    process.argv.some((arg) => arg.includes('--test') || /\.test\.[cm]?[jt]sx?$/i.test(arg))
  );
}

function enumerateExamDates(
  startDateIso: string,
  endDateIso: string,
  excludeWeekends: boolean
): string[] {
  const start = new Date(`${startDateIso}T00:00:00Z`);
  const end = new Date(`${endDateIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    throw new ExamTimetableHttpError(
      400,
      'Invalid examination window: endDate must be on or after startDate (YYYY-MM-DD).'
    );
  }

  const daysDiff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  if (daysDiff > 60) {
    throw new ExamTimetableHttpError(
      400,
      'Examination window cannot exceed 60 calendar days per automated schedule run.'
    );
  }

  const dates: string[] = [];
  for (let offset = 0; offset <= daysDiff; offset += 1) {
    const dt = new Date(start.getTime() + offset * 86_400_000);
    const dayOfWeek = dt.getUTCDay(); // 0 = Sun, 6 = Sat
    if (excludeWeekends && (dayOfWeek === 0 || dayOfWeek === 6)) continue;
    dates.push(dt.toISOString().slice(0, 10));
  }

  if (dates.length === 0) {
    throw new ExamTimetableHttpError(
      400,
      'No valid examination dates remain in the chosen range after weekend exclusions.'
    );
  }
  return dates;
}

function normalizeUnitCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, ' ');
}

function resolveUnitMetadata(unitCode: string, fallbackTitle?: string) {
  const normalized = normalizeUnitCode(unitCode);
  const direct = UNIT_CATALOG_METADATA[normalized];
  if (direct) return direct;

  const hyphenVersion = normalized.replace(/\s+/g, '-');
  if (UNIT_CATALOG_METADATA[hyphenVersion]) return UNIT_CATALOG_METADATA[hyphenVersion];

  const isCbt =
    normalized.startsWith('ICT') ||
    normalized.startsWith('AI') ||
    normalized.startsWith('NET') ||
    normalized.includes('LAB');

  return {
    unitCode: normalized,
    unitTitle: fallbackTitle?.trim() || `${normalized} Examination Paper`,
    departmentName: normalized.startsWith('FIN') || normalized.startsWith('ACC')
      ? 'Finance & Accounts'
      : normalized.startsWith('SCM')
      ? 'Procurement & Supply Chain'
      : 'School of Computing & Informatics',
    examBody: (normalized.startsWith('FIN') || normalized.startsWith('ACC')
      ? 'KASNEB'
      : 'HIGHTECH INTERNAL') as ExamBodyCode,
    deliveryMode: (isCbt ? 'CBT_LAB' : 'WRITTEN_HALL') as ExamDeliveryMode,
    durationMinutes: isCbt ? 120 : 150,
  };
}

interface UnitGroupCohort {
  unitKey: string;
  unitCode: string;
  unitTitle: string;
  departmentName: string;
  examBody: ExamBodyCode;
  deliveryMode: ExamDeliveryMode;
  durationMinutes: number;
  campusId: string;
  campusName: string;
  studentRegNos: string[];
  studentSet: Set<string>;
}

function selectInvigilatorPool(campusId: string) {
  const store = getDb();
  const preferredRoles = new Set([
    'EXAMINATIONS_OFFICER',
    'LECTURER',
    'ICT_TECHNICIAN',
    'HOD',
    'QUALITY_ASSURANCE',
    'REGISTRAR',
    'STUDENT_AFFAIRS',
  ]);
  const eligible = store.staffAccounts.filter((staff) => preferredRoles.has(staff.role));
  const campusObj = store.campuses.find((c) => c.id === campusId);
  const campusName = campusObj?.name ?? '';
  const campusFirst = eligible.filter(
    (s) =>
      s.campus === campusName ||
      (Array.isArray(s.allowedCampuses) && s.allowedCampuses.includes(campusName))
  );
  const remaining = eligible.filter((s) => !campusFirst.some((c) => c.id === s.id));
  return [...campusFirst, ...remaining];
}

function computeTimetableAudit(
  totalUnitsEvaluated: number,
  sessions: ScheduledExamPaper[],
  unscheduledIssues: UnscheduledPaperIssue[],
  conflictGraphEdges: number,
  availableVenues: ExamVenue[]
): TimetableAuditSummary {
  const slotStudentMap = new Map<string, Set<string>>();
  const slotVenueMap = new Map<string, Set<string>>();
  const slotInvigilatorMap = new Map<string, Set<string>>();
  const uniqueStudents = new Set<string>();
  const dailyMap = new Map<
    string,
    { sessionsCount: number; totalCandidates: number; totalVenueCapacity: number }
  >();

  let studentConflictsDetected = 0;
  let venueConflictsDetected = 0;
  let invigilatorConflictsDetected = 0;
  let totalRegistrationsCovered = 0;
  let utilizationSum = 0;
  let softCapRelaxedCount = 0;

  for (const session of sessions) {
    const bucketKey = `${session.examDate}::${session.slotId}`;
    if (!slotStudentMap.has(bucketKey)) slotStudentMap.set(bucketKey, new Set());
    if (!slotVenueMap.has(bucketKey)) slotVenueMap.set(bucketKey, new Set());
    if (!slotInvigilatorMap.has(bucketKey)) slotInvigilatorMap.set(bucketKey, new Set());

    const seenStudents = slotStudentMap.get(bucketKey)!;
    for (const regNo of session.studentRegNos) {
      uniqueStudents.add(regNo);
      if (seenStudents.has(regNo)) {
        studentConflictsDetected += 1;
      } else {
        seenStudents.add(regNo);
      }
    }

    const seenVenues = slotVenueMap.get(bucketKey)!;
    if (seenVenues.has(session.venueId)) {
      venueConflictsDetected += 1;
    } else {
      seenVenues.add(session.venueId);
    }

    const seenInvig = slotInvigilatorMap.get(bucketKey)!;
    if (seenInvig.has(session.invigilatorId)) {
      invigilatorConflictsDetected += 1;
    } else {
      seenInvig.add(session.invigilatorId);
    }

    totalRegistrationsCovered += session.registeredCount;
    utilizationSum += session.occupancyPct;
    if (session.softCapRelaxed) softCapRelaxedCount += 1;

    const existingDay = dailyMap.get(session.examDate) ?? {
      sessionsCount: 0,
      totalCandidates: 0,
      totalVenueCapacity: 0,
    };
    existingDay.sessionsCount += 1;
    existingDay.totalCandidates += session.registeredCount;
    existingDay.totalVenueCapacity += session.venueCapacity;
    dailyMap.set(session.examDate, existingDay);
  }

  const fallbackTotalCapacity = availableVenues.reduce((sum, v) => sum + v.capacity, 0) || 100;
  const dailyLoad: DailyScheduleSummary[] = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([examDate, info]) => ({
      examDate,
      sessionsCount: info.sessionsCount,
      totalCandidates: info.totalCandidates,
      totalVenueCapacity: info.totalVenueCapacity || fallbackTotalCapacity,
      utilizationPct:
        info.totalVenueCapacity > 0
          ? Math.round((info.totalCandidates / info.totalVenueCapacity) * 100)
          : 0,
    }));

  return {
    totalUnitsEvaluated,
    scheduledUnitsCount: sessions.length,
    unscheduledUnitsCount: unscheduledIssues.length,
    totalRegistrationsCovered,
    uniqueStudentsCovered: uniqueStudents.size,
    studentConflictsDetected,
    venueConflictsDetected,
    invigilatorConflictsDetected,
    averageRoomUtilizationPct:
      sessions.length > 0 ? Math.round(utilizationSum / sessions.length) : 0,
    softCapRelaxedCount,
    dailyLoad,
    conflictGraphEdges,
  };
}

export const examTimetableService = {
  async listCourseRegistrations(filters?: {
    academicPeriodId?: string;
    campusId?: string;
  }): Promise<ExamCourseRegistration[]> {
    const state = getModuleState();
    const combined = new Map<string, ExamCourseRegistration>();

    const upsertItem = (item: ExamCourseRegistration) => {
      const dedupeKey = `${item.studentRegNo.toUpperCase()}::${normalizeUnitCode(item.unitCode)}`;
      if (!combined.has(dedupeKey)) {
        combined.set(dedupeKey, item);
      }
    };

    if (!isCleanNoDemoRuntime()) {
      for (const row of createBaselineCohortRegistrations()) {
        upsertItem(row);
      }
    }

    if (isPostgresConfigured() && !isTestRuntime()) {
      try {
        const pgRows = await withPgRetry(() =>
          db
            .select({
              regId: academicRegistrations.id,
              periodId: academicRegistrations.academicPeriodId,
              unitsJson: academicRegistrations.unitsJson,
              studentRegNo: studentProfiles.registrationNumber,
              studentName: studentProfiles.fullName,
              programmeName: studentProfiles.programmeName,
              campusId: studentProfiles.campusId,
              campusName: studentProfiles.campusName,
            })
            .from(academicRegistrations)
            .innerJoin(
              studentProfiles,
              eq(academicRegistrations.studentProfileId, studentProfiles.id)
            )
            .where(ne(academicRegistrations.approvalStatus, 'REJECTED'))
        );

        for (const row of pgRows) {
          const units = Array.isArray(row.unitsJson) ? row.unitsJson : [];
          for (const u of units) {
            const meta = resolveUnitMetadata(u.code, u.title);
            upsertItem({
              id: `pg-${row.regId}-${meta.unitCode.replace(/[^A-Z0-9]/gi, '').toLowerCase()}`,
              studentRegNo: row.studentRegNo.toUpperCase(),
              studentName: row.studentName,
              programmeName: row.programmeName || 'HIGHTECH Academic Programme',
              campusId: row.campusId || 'cmp-nairobi',
              campusName: row.campusName || 'Nairobi Main Campus',
              academicPeriodId: row.periodId,
              unitCode: meta.unitCode,
              unitTitle: u.title || meta.unitTitle,
              departmentName: meta.departmentName,
              examBody: meta.examBody,
              deliveryMode: meta.deliveryMode,
              durationMinutes: meta.durationMinutes,
              source: 'POSTGRES_SIS',
            });
          }
        }
      } catch {
        // Resilient fallback to store + baseline cohorts if Postgres is temporarily unreachable
      }
    }

    for (const manual of state.manualRegistrations) {
      const dedupeKey = `${manual.studentRegNo.toUpperCase()}::${normalizeUnitCode(manual.unitCode)}`;
      combined.set(dedupeKey, manual);
    }

    return Array.from(combined.values()).filter((row) => {
      if (
        filters?.academicPeriodId &&
        filters.academicPeriodId !== 'ALL' &&
        row.academicPeriodId !== filters.academicPeriodId
      ) {
        return false;
      }
      if (filters?.campusId && filters.campusId !== 'ALL' && row.campusId !== filters.campusId) {
        return false;
      }
      return true;
    });
  },

  async registerStudentUnit(
    input: {
      studentRegNo: string;
      studentName: string;
      programmeName?: string;
      campusId?: string;
      academicPeriodId?: string;
      unitCode: string;
      unitTitle?: string;
      deliveryMode?: ExamDeliveryMode;
      examBody?: ExamBodyCode;
    },
    actor: ExamTimetableActor
  ): Promise<ExamCourseRegistration> {
    const regNo = String(input.studentRegNo ?? '').trim().toUpperCase();
    const studentName = String(input.studentName ?? '').trim();
    const unitCode = normalizeUnitCode(String(input.unitCode ?? ''));
    if (!regNo || !studentName || !unitCode) {
      throw new ExamTimetableHttpError(
        400,
        'studentRegNo, studentName, and unitCode are required to record a course registration.'
      );
    }

    const store = getDb();
    const state = getModuleState();
    const campusId = input.campusId?.trim() || 'cmp-nairobi';
    const campus = store.campuses.find((c) => c.id === campusId) ?? store.campuses[0];
    const meta = resolveUnitMetadata(unitCode, input.unitTitle);

    const record: ExamCourseRegistration = {
      id: `mreg-${crypto.randomUUID().slice(0, 8)}`,
      studentRegNo: regNo,
      studentName,
      programmeName: input.programmeName?.trim() || 'Diploma in Information Communication Technology',
      campusId: campus.id,
      campusName: campus.name,
      academicPeriodId: input.academicPeriodId?.trim() || 'term-2026-may',
      unitCode: meta.unitCode,
      unitTitle: input.unitTitle?.trim() || meta.unitTitle,
      departmentName: meta.departmentName,
      examBody: input.examBody || meta.examBody,
      deliveryMode: input.deliveryMode || meta.deliveryMode,
      durationMinutes: meta.durationMinutes,
      source: 'MANUAL',
    };

    const existingIdx = state.manualRegistrations.findIndex(
      (r) => r.studentRegNo === record.studentRegNo && normalizeUnitCode(r.unitCode) === record.unitCode
    );
    if (existingIdx >= 0) {
      state.manualRegistrations[existingIdx] = record;
    } else {
      state.manualRegistrations.unshift(record);
    }

    appendAudit(
      state,
      actor,
      'COURSE_REGISTRATION_RECORDED',
      `Registered ${record.studentRegNo} (${record.studentName}) for ${record.unitCode} (${record.deliveryMode}).`
    );
    saveDb(store);
    return record;
  },

  listVenues(): ExamVenue[] {
    return getModuleState().venues;
  },

  createVenue(
    input: {
      code: string;
      name: string;
      campusId: string;
      venueType: ExamDeliveryMode;
      capacity: number;
    },
    actor: ExamTimetableActor
  ): ExamVenue {
    const code = String(input.code ?? '').trim().toUpperCase();
    const name = String(input.name ?? '').trim();
    const capacity = Number(input.capacity ?? 0);
    if (!code || !name || !Number.isFinite(capacity) || capacity < 5 || capacity > 1000) {
      throw new ExamTimetableHttpError(
        400,
        'Venue requires code, name, and capacity between 5 and 1000 seats.'
      );
    }

    const store = getDb();
    const state = getModuleState();
    const campus = store.campuses.find((c) => c.id === input.campusId);
    if (!campus) {
      throw new ExamTimetableHttpError(404, 'Selected campus does not exist.');
    }
    if (state.venues.some((v) => v.code === code)) {
      throw new ExamTimetableHttpError(409, `Examination venue ${code} already exists.`);
    }

    const venue: ExamVenue = {
      id: `ven-${crypto.randomUUID().slice(0, 8)}`,
      code,
      name,
      campusId: campus.id,
      campusName: campus.name,
      venueType: input.venueType === 'CBT_LAB' ? 'CBT_LAB' : 'WRITTEN_HALL',
      capacity: Math.floor(capacity),
      active: true,
    };
    state.venues.push(venue);
    appendAudit(
      state,
      actor,
      'VENUE_CREATED',
      `Added ${venue.venueType} venue ${venue.name} (${venue.capacity} seats) at ${venue.campusName}.`
    );
    saveDb(store);
    return venue;
  },

  listRuns(): ExamTimetableRun[] {
    return getModuleState().runs;
  },

  getLatestPublishedRun(): ExamTimetableRun | null {
    const runs = getModuleState().runs;
    return runs.find((r) => r.status === 'PUBLISHED') ?? null;
  },

  getOverviewPayload: async () => {
    const state = getModuleState();
    const registrations = await examTimetableService.listCourseRegistrations();
    const invigilators = selectInvigilatorPool('cmp-nairobi').map((s) => ({
      id: s.id,
      fullName: s.fullName,
      role: s.role,
      roleTitle: s.roleTitle,
      campus: s.campus,
    }));
    return {
      venues: state.venues,
      registrations,
      runs: state.runs,
      publishedRun: state.runs.find((r) => r.status === 'PUBLISHED') ?? null,
      defaultTimeSlots: DEFAULT_EXAM_TIME_SLOTS,
      invigilators,
      auditLogs: state.auditLogs.slice(0, 30),
    };
  },

  async generateTimetableRun(
    rawConfig: Partial<ExamTimetableGenerationConfig>,
    actor: ExamTimetableActor
  ): Promise<ExamTimetableRun> {
    const state = getModuleState();
    const store = getDb();

    const config: ExamTimetableGenerationConfig = {
      title: String(rawConfig.title ?? '').trim() || 'Institutional Examination Timetable',
      academicPeriodId: String(rawConfig.academicPeriodId ?? 'ALL').trim() || 'ALL',
      startDate: String(rawConfig.startDate ?? '2026-06-15').trim(),
      endDate: String(rawConfig.endDate ?? '2026-06-26').trim(),
      campusId: String(rawConfig.campusId ?? 'ALL').trim() || 'ALL',
      deliveryFilter:
        rawConfig.deliveryFilter === 'WRITTEN_HALL' || rawConfig.deliveryFilter === 'CBT_LAB'
          ? rawConfig.deliveryFilter
          : 'BOTH',
      examBodyFilter: rawConfig.examBodyFilter && rawConfig.examBodyFilter !== 'ALL'
        ? rawConfig.examBodyFilter
        : 'ALL',
      maxExamsPerStudentPerDay:
        Number(rawConfig.maxExamsPerStudentPerDay) === 2 ? 2 : 1,
      allowRelaxDailyCap: rawConfig.allowRelaxDailyCap !== false,
      excludeWeekends: rawConfig.excludeWeekends !== false,
      timeSlots:
        Array.isArray(rawConfig.timeSlots) && rawConfig.timeSlots.length > 0
          ? rawConfig.timeSlots
          : DEFAULT_EXAM_TIME_SLOTS,
    };

    const dates = enumerateExamDates(config.startDate, config.endDate, config.excludeWeekends);
    const registrations = await this.listCourseRegistrations({
      academicPeriodId: config.academicPeriodId,
      campusId: config.campusId,
    });

    const filteredRegistrations = registrations.filter((reg) => {
      if (config.deliveryFilter !== 'BOTH' && reg.deliveryMode !== config.deliveryFilter) {
        return false;
      }
      if (config.examBodyFilter !== 'ALL' && reg.examBody !== config.examBodyFilter) {
        return false;
      }
      return true;
    });

    if (filteredRegistrations.length === 0) {
      throw new ExamTimetableHttpError(
        400,
        'No course registrations match the selected filters (campus, delivery mode, or examining body).'
      );
    }

    // Group registrations into Exam Unit Cohorts (unitCode + campusId)
    const cohortMap = new Map<string, UnitGroupCohort>();
    for (const reg of filteredRegistrations) {
      const unitKey = `${normalizeUnitCode(reg.unitCode)}::${reg.campusId}`;
      let cohort = cohortMap.get(unitKey);
      if (!cohort) {
        cohort = {
          unitKey,
          unitCode: normalizeUnitCode(reg.unitCode),
          unitTitle: reg.unitTitle,
          departmentName: reg.departmentName,
          examBody: reg.examBody,
          deliveryMode: reg.deliveryMode,
          durationMinutes: reg.durationMinutes,
          campusId: reg.campusId,
          campusName: reg.campusName,
          studentRegNos: [],
          studentSet: new Set<string>(),
        };
        cohortMap.set(unitKey, cohort);
      }
      if (!cohort.studentSet.has(reg.studentRegNo)) {
        cohort.studentSet.add(reg.studentRegNo);
        cohort.studentRegNos.push(reg.studentRegNo);
      }
    }

    const cohorts = Array.from(cohortMap.values());

    // Build Student Co-Registration Conflict Graph
    const conflictNeighbors = new Map<string, Set<string>>();
    for (const c of cohorts) conflictNeighbors.set(c.unitKey, new Set());
    let conflictGraphEdges = 0;

    for (let i = 0; i < cohorts.length; i += 1) {
      for (let j = i + 1; j < cohorts.length; j += 1) {
        const a = cohorts[i];
        const b = cohorts[j];
        let sharesStudent = false;
        for (const stu of a.studentSet) {
          if (b.studentSet.has(stu)) {
            sharesStudent = true;
            break;
          }
        }
        if (sharesStudent) {
          conflictNeighbors.get(a.unitKey)!.add(b.unitKey);
          conflictNeighbors.get(b.unitKey)!.add(a.unitKey);
          conflictGraphEdges += 1;
        }
      }
    }

    // Build candidate (date, slot) buckets ordered to spread papers smoothly
    const slotBuckets: { examDate: string; slot: ExamTimeSlot; bucketKey: string }[] = [];
    for (let slotIdx = 0; slotIdx < config.timeSlots.length; slotIdx += 1) {
      const slot = config.timeSlots[slotIdx];
      for (const examDate of dates) {
        slotBuckets.push({
          examDate,
          slot,
          bucketKey: `${examDate}::${slot.id}`,
        });
      }
    }

    // Track state during DSatur graph coloring + resource allocation
    const scheduledSessions: ScheduledExamPaper[] = [];
    const unscheduledIssues: UnscheduledPaperIssue[] = [];
    const bucketBusyStudents = new Map<string, Set<string>>();
    const bucketBusyVenues = new Map<string, Set<string>>();
    const bucketBusyInvigilators = new Map<string, Set<string>>();
    const studentDailyCount = new Map<string, number>(); // key: `${examDate}::${regNo}`
    const assignedSlotByUnit = new Map<string, string>(); // unitKey -> bucketKey
    const unplaced = new Set<string>(cohorts.map((c) => c.unitKey));
    const cohortByKey = new Map<string, UnitGroupCohort>(cohorts.map((c) => [c.unitKey, c]));

    const activeVenues = state.venues.filter((v) => v.active);

    const pickNextCohort = (): UnitGroupCohort | null => {
      let best: UnitGroupCohort | null = null;
      let bestSat = -1;
      let bestDeg = -1;

      for (const key of unplaced) {
        const candidate = cohortByKey.get(key)!;
        const neighbors = conflictNeighbors.get(key)!;
        const neighborSlots = new Set<string>();
        for (const nKey of neighbors) {
          const slotUsed = assignedSlotByUnit.get(nKey);
          if (slotUsed) neighborSlots.add(slotUsed);
        }
        const sat = neighborSlots.size;
        const deg = neighbors.size;

        if (
          !best ||
          sat > bestSat ||
          (sat === bestSat && deg > bestDeg) ||
          (sat === bestSat &&
            deg === bestDeg &&
            candidate.deliveryMode === 'CBT_LAB' &&
            best.deliveryMode !== 'CBT_LAB') ||
          (sat === bestSat &&
            deg === bestDeg &&
            candidate.deliveryMode === best.deliveryMode &&
            candidate.studentRegNos.length > best.studentRegNos.length)
        ) {
          best = candidate;
          bestSat = sat;
          bestDeg = deg;
        }
      }
      return best;
    };

    const tryAssignBucket = (
      cohort: UnitGroupCohort,
      dailyLimit: number,
      softCapRelaxed: boolean
    ): ScheduledExamPaper | null => {
      // Score buckets by how balanced the day's load currently is (preferring fewer active exams on that day)
      const orderedBuckets = [...slotBuckets].sort((b1, b2) => {
        const dayCount1 = scheduledSessions.filter((s) => s.examDate === b1.examDate).length;
        const dayCount2 = scheduledSessions.filter((s) => s.examDate === b2.examDate).length;
        if (dayCount1 !== dayCount2) return dayCount1 - dayCount2;
        return b1.examDate.localeCompare(b2.examDate);
      });

      const invigilatorPool = selectInvigilatorPool(cohort.campusId);

      for (const bucket of orderedBuckets) {
        const busyStudents = bucketBusyStudents.get(bucket.bucketKey) ?? new Set<string>();
        const busyVenues = bucketBusyVenues.get(bucket.bucketKey) ?? new Set<string>();
        const busyInvigs = bucketBusyInvigilators.get(bucket.bucketKey) ?? new Set<string>();

        // Hard Check 1: Zero student clash in same time slot
        let hasSlotClash = false;
        let exceedsDailyLimit = false;
        for (const regNo of cohort.studentRegNos) {
          if (busyStudents.has(regNo)) {
            hasSlotClash = true;
            break;
          }
          const countOnDay = studentDailyCount.get(`${bucket.examDate}::${regNo}`) ?? 0;
          if (countOnDay >= dailyLimit) {
            exceedsDailyLimit = true;
            break;
          }
        }
        if (hasSlotClash || exceedsDailyLimit) continue;

        // Hard Check 2: Venue matching campus, delivery mode, capacity >= registeredCount, and free
        const compatibleVenues = activeVenues
          .filter(
            (v) =>
              v.campusId === cohort.campusId &&
              v.venueType === cohort.deliveryMode &&
              v.capacity >= cohort.studentRegNos.length &&
              !busyVenues.has(v.id)
          )
          .sort((a, b) => a.capacity - b.capacity);

        const venue = compatibleVenues[0];
        if (!venue) continue;

        // Hard Check 3: Available invigilator without double-booking
        const invigilator = invigilatorPool.find((inv) => !busyInvigs.has(inv.id));
        if (!invigilator) continue;

        // Place paper
        if (!bucketBusyStudents.has(bucket.bucketKey)) {
          bucketBusyStudents.set(bucket.bucketKey, new Set());
        }
        if (!bucketBusyVenues.has(bucket.bucketKey)) {
          bucketBusyVenues.set(bucket.bucketKey, new Set());
        }
        if (!bucketBusyInvigilators.has(bucket.bucketKey)) {
          bucketBusyInvigilators.set(bucket.bucketKey, new Set());
        }

        const bucketStudentsRef = bucketBusyStudents.get(bucket.bucketKey)!;
        for (const regNo of cohort.studentRegNos) {
          bucketStudentsRef.add(regNo);
          const dayKey = `${bucket.examDate}::${regNo}`;
          studentDailyCount.set(dayKey, (studentDailyCount.get(dayKey) ?? 0) + 1);
        }
        bucketBusyVenues.get(bucket.bucketKey)!.add(venue.id);
        bucketBusyInvigilators.get(bucket.bucketKey)!.add(invigilator.id);
        assignedSlotByUnit.set(cohort.unitKey, bucket.bucketKey);

        const registeredCount = cohort.studentRegNos.length;
        return {
          id: `esp-${crypto.randomUUID().slice(0, 8)}`,
          unitKey: cohort.unitKey,
          unitCode: cohort.unitCode,
          unitTitle: cohort.unitTitle,
          departmentName: cohort.departmentName,
          examBody: cohort.examBody,
          deliveryMode: cohort.deliveryMode,
          campusId: cohort.campusId,
          campusName: cohort.campusName,
          examDate: bucket.examDate,
          slotId: bucket.slot.id,
          slotLabel: bucket.slot.label,
          startTime: bucket.slot.startTime,
          endTime: bucket.slot.endTime,
          durationMinutes: cohort.durationMinutes,
          venueId: venue.id,
          venueName: venue.name,
          venueCapacity: venue.capacity,
          invigilatorId: invigilator.id,
          invigilatorName: invigilator.fullName,
          invigilatorRole: invigilator.roleTitle,
          registeredCount,
          studentRegNos: [...cohort.studentRegNos],
          occupancyPct: Math.min(100, Math.round((registeredCount / venue.capacity) * 100)),
          softCapRelaxed,
        };
      }

      return null;
    };

    while (unplaced.size > 0) {
      const next = pickNextCohort();
      if (!next) break;
      unplaced.delete(next.unitKey);

      let placed = tryAssignBucket(next, config.maxExamsPerStudentPerDay, false);
      if (!placed && config.allowRelaxDailyCap && config.maxExamsPerStudentPerDay < 2) {
        placed = tryAssignBucket(next, 2, true);
      }

      if (placed) {
        scheduledSessions.push(placed);
      } else {
        const campusMatchingVenues = activeVenues.filter(
          (v) =>
            v.campusId === next.campusId &&
            v.venueType === next.deliveryMode &&
            v.capacity >= next.studentRegNos.length
        );
        const neighborUnitCodes = Array.from(conflictNeighbors.get(next.unitKey) ?? []).map(
          (k) => cohortByKey.get(k)?.unitCode ?? k
        );
        const reason =
          campusMatchingVenues.length === 0
            ? `No active ${next.deliveryMode} venue at ${next.campusName} has capacity >= ${next.studentRegNos.length} candidates.`
            : `All ${slotBuckets.length} slots in window conflict with co-registered units (${neighborUnitCodes.join(', ') || 'none'}), venue occupancy, or daily student limits.`;

        unscheduledIssues.push({
          unitKey: next.unitKey,
          unitCode: next.unitCode,
          unitTitle: next.unitTitle,
          campusName: next.campusName,
          deliveryMode: next.deliveryMode,
          registeredCount: next.studentRegNos.length,
          reason,
          conflictingUnitCodes: neighborUnitCodes,
        });
      }
    }

    scheduledSessions.sort((a, b) => {
      const dateCmp = a.examDate.localeCompare(b.examDate);
      if (dateCmp !== 0) return dateCmp;
      const timeCmp = a.startTime.localeCompare(b.startTime);
      if (timeCmp !== 0) return timeCmp;
      return a.unitCode.localeCompare(b.unitCode);
    });

    const audit = computeTimetableAudit(
      cohorts.length,
      scheduledSessions,
      unscheduledIssues,
      conflictGraphEdges,
      activeVenues
    );

    const runIndex = state.runs.length + 1;
    const run: ExamTimetableRun = {
      id: `ett-run-${crypto.randomUUID().slice(0, 8)}`,
      reference: `ETT-2026-${String(runIndex).padStart(3, '0')}`,
      title: config.title,
      status: 'DRAFT',
      config,
      sessions: scheduledSessions,
      unscheduledIssues,
      audit,
      generatedById: actor.id,
      generatedByName: actor.name,
      generatedAt: new Date().toISOString(),
    };

    state.runs.unshift(run);
    appendAudit(
      state,
      actor,
      'TIMETABLE_GENERATED',
      `Generated ${run.reference}: ${audit.scheduledUnitsCount}/${audit.totalUnitsEvaluated} units scheduled with ${audit.studentConflictsDetected} student clashes.`
    );
    saveDb(store);
    return run;
  },

  reassignSession(
    runId: string,
    sessionId: string,
    patch: {
      examDate?: string;
      slotId?: string;
      venueId?: string;
      invigilatorId?: string;
    },
    actor: ExamTimetableActor
  ): ExamTimetableRun {
    const store = getDb();
    const state = getModuleState();
    const run = state.runs.find((r) => r.id === runId);
    if (!run) {
      throw new ExamTimetableHttpError(404, 'Exam timetable run not found.');
    }

    const sessionIdx = run.sessions.findIndex((s) => s.id === sessionId);
    if (sessionIdx < 0) {
      throw new ExamTimetableHttpError(404, 'Scheduled exam paper not found.');
    }

    const current = run.sessions[sessionIdx];
    const targetDate = patch.examDate?.trim() || current.examDate;
    const targetSlot =
      run.config.timeSlots.find((s) => s.id === (patch.slotId || current.slotId)) ??
      DEFAULT_EXAM_TIME_SLOTS.find((s) => s.id === (patch.slotId || current.slotId));
    if (!targetSlot) {
      throw new ExamTimetableHttpError(400, 'Selected exam time slot does not exist.');
    }

    const targetVenue = state.venues.find((v) => v.id === (patch.venueId || current.venueId));
    if (!targetVenue) {
      throw new ExamTimetableHttpError(404, 'Selected examination venue not found.');
    }
    if (targetVenue.capacity < current.registeredCount) {
      throw new ExamTimetableHttpError(
        409,
        `Venue capacity clash: ${targetVenue.name} holds ${targetVenue.capacity} seats, below ${current.registeredCount} registered candidates.`
      );
    }

    const targetStaff = store.staffAccounts.find(
      (s) => s.id === (patch.invigilatorId || current.invigilatorId)
    );
    if (!targetStaff) {
      throw new ExamTimetableHttpError(404, 'Selected invigilator not found.');
    }

    const sameBucketOthers = run.sessions.filter(
      (s) => s.id !== current.id && s.examDate === targetDate && s.slotId === targetSlot.id
    );

    const conflictingStudents: string[] = [];
    const conflictingUnits = new Set<string>();
    const movingStudentSet = new Set(current.studentRegNos);

    for (const other of sameBucketOthers) {
      if (other.venueId === targetVenue.id) {
        throw new ExamTimetableHttpError(
          409,
          `Venue double-booking blocked: ${targetVenue.name} is already assigned to ${other.unitCode} on ${targetDate} (${targetSlot.startTime}-${targetSlot.endTime}).`
        );
      }
      if (other.invigilatorId === targetStaff.id) {
        throw new ExamTimetableHttpError(
          409,
          `Invigilator double-booking blocked: ${targetStaff.fullName} is already supervising ${other.unitCode} on ${targetDate} (${targetSlot.startTime}-${targetSlot.endTime}).`
        );
      }
      for (const regNo of other.studentRegNos) {
        if (movingStudentSet.has(regNo)) {
          conflictingStudents.push(regNo);
          conflictingUnits.add(other.unitCode);
        }
      }
    }

    if (conflictingStudents.length > 0) {
      throw new ExamTimetableHttpError(
        409,
        `Student timetable clash blocked: ${conflictingStudents.slice(0, 4).join(', ')} already sitting ${Array.from(
          conflictingUnits
        ).join(', ')} on ${targetDate} (${targetSlot.startTime}-${targetSlot.endTime}).`,
        { conflictingStudents, conflictingUnits: Array.from(conflictingUnits) }
      );
    }

    run.sessions[sessionIdx] = {
      ...current,
      examDate: targetDate,
      slotId: targetSlot.id,
      slotLabel: targetSlot.label,
      startTime: targetSlot.startTime,
      endTime: targetSlot.endTime,
      venueId: targetVenue.id,
      venueName: targetVenue.name,
      venueCapacity: targetVenue.capacity,
      invigilatorId: targetStaff.id,
      invigilatorName: targetStaff.fullName,
      invigilatorRole: targetStaff.roleTitle,
      occupancyPct: Math.min(100, Math.round((current.registeredCount / targetVenue.capacity) * 100)),
    };

    run.sessions.sort((a, b) => {
      const dateCmp = a.examDate.localeCompare(b.examDate);
      if (dateCmp !== 0) return dateCmp;
      return a.startTime.localeCompare(b.startTime);
    });

    run.audit = computeTimetableAudit(
      run.audit.totalUnitsEvaluated,
      run.sessions,
      run.unscheduledIssues,
      run.audit.conflictGraphEdges,
      state.venues
    );

    appendAudit(
      state,
      actor,
      'SESSION_REASSIGNED',
      `Moved ${current.unitCode} in ${run.reference} to ${targetDate} ${targetSlot.startTime}-${targetSlot.endTime} at ${targetVenue.name} (Invigilator: ${targetStaff.fullName}).`
    );
    saveDb(store);
    return run;
  },

  publishTimetableRun(runId: string, actor: ExamTimetableActor): ExamTimetableRun {
    const store = getDb();
    const state = getModuleState();
    const run = state.runs.find((r) => r.id === runId);
    if (!run) {
      throw new ExamTimetableHttpError(404, 'Exam timetable run not found.');
    }
    if (run.sessions.length === 0) {
      throw new ExamTimetableHttpError(400, 'Cannot publish an empty examination timetable.');
    }
    if (run.audit.studentConflictsDetected > 0 || run.audit.venueConflictsDetected > 0) {
      throw new ExamTimetableHttpError(
        409,
        'Timetable contains unresolved conflicts and cannot be published.'
      );
    }

    for (const existing of state.runs) {
      if (existing.id !== run.id && existing.status === 'PUBLISHED') {
        existing.status = 'ARCHIVED';
      }
    }

    run.status = 'PUBLISHED';
    run.publishedById = actor.id;
    run.publishedByName = actor.name;
    run.publishedAt = new Date().toISOString();

    appendAudit(
      state,
      actor,
      'TIMETABLE_PUBLISHED',
      `Published ${run.reference} (${run.sessions.length} conflict-free papers covering ${run.audit.uniqueStudentsCovered} candidates).`
    );
    saveDb(store);
    return run;
  },

  exportRunCsv(runId: string): { fileName: string; csv: string } {
    const state = getModuleState();
    const run = state.runs.find((r) => r.id === runId);
    if (!run) {
      throw new ExamTimetableHttpError(404, 'Exam timetable run not found.');
    }
    const headers = [
      'Date',
      'Time Window',
      'Slot',
      'Unit Code',
      'Unit Title',
      'Exam Body',
      'Delivery Mode',
      'Campus',
      'Venue',
      'Registered',
      'Capacity',
      'Occupancy %',
      'Invigilator',
    ];
    const rows = run.sessions.map((s) =>
      [
        s.examDate,
        `${s.startTime}-${s.endTime}`,
        s.slotLabel,
        s.unitCode,
        s.unitTitle,
        s.examBody,
        s.deliveryMode,
        s.campusName,
        s.venueName,
        s.registeredCount,
        s.venueCapacity,
        `${s.occupancyPct}%`,
        s.invigilatorName,
      ]
        .map(csvSafeCell)
        .join(',')
    );
    return {
      fileName: `${run.reference.toLowerCase()}-exam-timetable.csv`,
      csv: [headers.map(csvSafeCell).join(','), ...rows].join('\n'),
    };
  },

  getPublishedScheduleForStudent(studentRegNo: string) {
    const published = this.getLatestPublishedRun();
    if (!published) {
      return { publishedRun: null, papers: [] };
    }
    const normalizedReg = studentRegNo.trim().toUpperCase();
    const matching = published.sessions
      .filter((s) => s.studentRegNos.some((r) => r.toUpperCase() === normalizedReg))
      .map((s) => ({
        id: s.id,
        unitCode: s.unitCode,
        unitTitle: s.unitTitle,
        examBody: s.examBody,
        deliveryMode: s.deliveryMode,
        campusName: s.campusName,
        examDate: s.examDate,
        slotLabel: s.slotLabel,
        startTime: s.startTime,
        endTime: s.endTime,
        durationMinutes: s.durationMinutes,
        venueName: s.venueName,
        invigilatorName: s.invigilatorName,
      }));
    return {
      publishedRun: {
        id: published.id,
        reference: published.reference,
        title: published.title,
        publishedAt: published.publishedAt,
      },
      papers: matching,
    };
  },

  getPublishedScheduleForStaff(staffId: string) {
    const published = this.getLatestPublishedRun();
    if (!published) {
      return { publishedRun: null, sessions: [] };
    }
    return {
      publishedRun: {
        id: published.id,
        reference: published.reference,
        title: published.title,
        publishedAt: published.publishedAt,
      },
      sessions: published.sessions.filter((s) => s.invigilatorId === staffId),
    };
  },

  getSessionAttendance(runId: string, sessionId: string, actor: ExamTimetableActor) {
    const state = getModuleState();
    const paper = resolveRunPaper(state, runId, sessionId);
    assertAttendanceActor(paper, actor);
    const records = ensureAttendanceRecords(paper);
    saveDb(getDb());
    return attendanceSummary(paper, records);
  },

  recordCandidateAttendance(
    runId: string,
    sessionId: string,
    input: {
      studentRegNo: string;
      action: 'CHECK_IN' | 'MARK_ABSENT' | 'COLLECT_SCRIPT';
      idVerified?: boolean;
      note?: string;
    },
    actor: ExamTimetableActor
  ) {
    const store = getDb();
    const state = getModuleState();
    const paper = resolveRunPaper(state, runId, sessionId);
    assertAttendanceActor(paper, actor);

    const regNo = String(input.studentRegNo ?? '').trim().toUpperCase();
    if (!regNo) {
      throw new ExamTimetableHttpError(400, 'studentRegNo is required.');
    }
    const records = ensureAttendanceRecords(paper);
    const record = records.find((r) => r.studentRegNo === regNo);
    if (!record) {
      throw new ExamTimetableHttpError(
        404,
        `Candidate ${regNo} is not registered for ${paper.unitCode} in this venue session.`
      );
    }

    const nowIso = new Date().toISOString();
    const note = typeof input.note === 'string' && input.note.trim() ? input.note.trim() : record.note;

    if (input.action === 'CHECK_IN') {
      if (input.idVerified !== true) {
        throw new ExamTimetableHttpError(
          400,
          'Candidate identity must be verified (idVerified=true) before check-in.'
        );
      }
      if (record.status === 'ABSENT') {
        throw new ExamTimetableHttpError(409, `Candidate ${regNo} was already marked absent.`);
      }
      record.status = 'CHECKED_IN';
      record.idVerified = true;
      record.checkedInAt = record.checkedInAt ?? nowIso;
      record.checkedInById = actor.id;
      record.checkedInByName = actor.name;
      record.note = note;
      appendAudit(state, actor, 'CANDIDATE_CHECKED_IN', `${regNo} checked in for ${paper.unitCode} at ${paper.venueName} with identity verified.`);
    } else if (input.action === 'MARK_ABSENT') {
      if (record.status === 'CHECKED_IN') {
        throw new ExamTimetableHttpError(409, `Candidate ${regNo} is already checked in and cannot be marked absent.`);
      }
      record.status = 'ABSENT';
      record.note = note;
      appendAudit(state, actor, 'CANDIDATE_MARKED_ABSENT', `${regNo} marked absent for ${paper.unitCode} at ${paper.venueName}.`);
    } else if (input.action === 'COLLECT_SCRIPT') {
      if (record.status !== 'CHECKED_IN') {
        throw new ExamTimetableHttpError(409, `Script for ${regNo} can only be collected after check-in.`);
      }
      if (record.scriptCollected) {
        throw new ExamTimetableHttpError(409, `Script for ${regNo} was already collected.`);
      }
      record.scriptCollected = true;
      record.scriptCollectedAt = nowIso;
      record.scriptCollectedByName = actor.name;
      record.note = note;
      appendAudit(state, actor, 'SCRIPT_COLLECTED', `Answer script collected from ${regNo} for ${paper.unitCode}.`);
      if (records.filter((r) => r.status === 'CHECKED_IN').every((r) => r.scriptCollected)) {
        paper.scriptsCollectedAt = nowIso;
        paper.scriptsCollectedByName = actor.name;
      }
    } else {
      throw new ExamTimetableHttpError(400, 'action must be CHECK_IN, MARK_ABSENT, or COLLECT_SCRIPT.');
    }

    saveDb(store);
    return attendanceSummary(paper, records);
  },
};
