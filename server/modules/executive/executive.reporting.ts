import type { ExecutiveKpi, ExecutiveDepartmentSummary, ExecutiveOverview, ExecutiveFilter, PaginatedResult } from './executive.types.ts';

export interface NormalizedDepartmentRecord { id: string; name: string; campusId: string | null; }
export interface NormalizedProgrammeRecord { id: string; departmentId: string; campusId: string | null; active: boolean; }
export interface NormalizedStudentRecord { id: string; departmentId: string | null; programmeId: string | null; campusId: string | null; status: string; academicRisk: boolean; }
export interface NormalizedLecturerRecord { id: string; departmentId: string | null; campusId: string | null; active: boolean; }
export interface NormalizedAttendanceRecord { id: string; departmentId: string; campusId: string | null; attendanceRate: number; date: string; }
export interface NormalizedTeachingCoverageRecord { id: string; departmentId: string; campusId: string | null; plannedTopics: number; completedTopics: number; }
export interface NormalizedAssessmentRecord { id: string; departmentId: string; campusId: string | null; status: string; createdAt: string; }
export interface NormalizedModerationRecord { id: string; departmentId: string; campusId: string | null; status: string; }
export interface ExecutiveReportingDataset { departments: NormalizedDepartmentRecord[]; programmes: NormalizedProgrammeRecord[]; students: NormalizedStudentRecord[]; lecturers: NormalizedLecturerRecord[]; attendance: NormalizedAttendanceRecord[]; teachingCoverage: NormalizedTeachingCoverageRecord[]; assessments: NormalizedAssessmentRecord[]; moderation: NormalizedModerationRecord[]; pendingDecisions: number; activeTasks: number; overdueTasks: number; activeDelegations: number; criticalAlerts: number; }
export interface ReportingScope { campusIds: string[]; departmentIds: string[]; institutionWide: boolean; }

function safePercentage(n: number, d: number): number { if (d <= 0) return 0; const r = (n / d) * 100; if (!Number.isFinite(r)) return 0; return Math.max(0, Math.min(100, Math.round(r))); }
function average(values: number[]): number { if (values.length === 0) return 0; const valid = values.filter((v) => Number.isFinite(v)); if (valid.length === 0) return 0; return Math.round(valid.reduce((s, v) => s + v, 0) / valid.length); }
function inScope(record: { campusId?: string | null; departmentId?: string | null }, scope: ReportingScope): boolean {
  if (scope.institutionWide) return true;
  if (record.campusId && scope.campusIds.length > 0 && !scope.campusIds.includes(record.campusId)) return false;
  if (record.departmentId && scope.departmentIds.length > 0 && !scope.departmentIds.includes(record.departmentId)) return false;
  return true;
}

function calculateDepartmentSummary(department: NormalizedDepartmentRecord, dataset: ExecutiveReportingDataset, scope: ReportingScope): ExecutiveDepartmentSummary {
  const students = dataset.students.filter((s) => s.departmentId === department.id && inScope(s, scope) && s.status === 'ACTIVE');
  const programmes = dataset.programmes.filter((p) => p.departmentId === department.id && p.active && inScope(p, scope));
  const lecturers = dataset.lecturers.filter((l) => l.departmentId === department.id && l.active && inScope(l, scope));
  const attendance = dataset.attendance.filter((a) => a.departmentId === department.id && inScope(a, scope));
  const coverage = dataset.teachingCoverage.filter((c) => c.departmentId === department.id && inScope(c, scope));
  const assessments = dataset.assessments.filter((a) => a.departmentId === department.id && inScope(a, scope));
  const moderation = dataset.moderation.filter((m) => m.departmentId === department.id && inScope(m, scope));
  const plannedTopics = coverage.reduce((s, i) => s + Math.max(0, i.plannedTopics), 0);
  const completedTopics = coverage.reduce((s, i) => s + Math.max(0, i.completedTopics), 0);
  const completedAssessments = assessments.filter((a) => ['COMPLETED','MARKING_COMPLETE','RELEASED','APPROVED'].includes(a.status)).length;
  const pendingModerationCount = moderation.filter((m) => !['APPROVED','MODERATION_PASSED'].includes(m.status)).length;
  const academicRiskCount = students.filter((s) => s.academicRisk).length;
  return { departmentId: department.id, departmentName: department.name, campusId: department.campusId, programmeCount: programmes.length, activeStudentCount: students.length, lecturerCount: lecturers.length, attendancePercentage: average(attendance.map((a) => a.attendanceRate)), teachingCoveragePercentage: safePercentage(completedTopics, plannedTopics), assessmentCompletionPercentage: safePercentage(completedAssessments, assessments.length), pendingModerationCount, academicRiskCount };
}

function calculateKpis(dataset: ExecutiveReportingDataset, departments: ExecutiveDepartmentSummary[]): ExecutiveKpi[] {
  const activeStudents = departments.reduce((s, d) => s + d.activeStudentCount, 0);
  const activeLecturers = departments.reduce((s, d) => s + d.lecturerCount, 0);
  const attendance = average(departments.map((d) => d.attendancePercentage));
  const coverage = average(departments.map((d) => d.teachingCoveragePercentage));
  const moderationPending = departments.reduce((s, d) => s + d.pendingModerationCount, 0);
  const academicRisk = departments.reduce((s, d) => s + d.academicRiskCount, 0);
  return [
    { key: 'active-students', label: 'Active students', value: activeStudents, unit: 'students', trend: 'UNKNOWN', description: 'Students with active institutional enrolment.' },
    { key: 'active-lecturers', label: 'Active lecturers', value: activeLecturers, unit: 'lecturers', trend: 'UNKNOWN', description: 'Active lecturers represented in the reporting scope.' },
    { key: 'attendance', label: 'Average attendance', value: attendance, unit: '%', trend: 'UNKNOWN', description: 'Average attendance percentage across included departments.' },
    { key: 'teaching-coverage', label: 'Teaching coverage', value: coverage, unit: '%', trend: 'UNKNOWN', description: 'Completed teaching topics compared with planned topics.' },
    { key: 'moderation', label: 'Pending moderation', value: moderationPending, unit: 'assessments', trend: 'UNKNOWN', description: 'Assessment moderation work still awaiting completion.' },
    { key: 'academic-risk', label: 'Students at academic risk', value: academicRisk, unit: 'students', trend: 'UNKNOWN', description: 'Students with an active academic risk flag.' },
  ];
}

export function buildExecutiveOverview(actorRole: string, scopeDescription: string, scope: ReportingScope, dataset: ExecutiveReportingDataset): ExecutiveOverview {
  const visibleDepartments = dataset.departments.filter((d) => inScope(d, scope));
  const departmentSummaries = visibleDepartments.map((d) => calculateDepartmentSummary(d, dataset, scope));
  return { generatedAt: new Date().toISOString(), actorRole, scopeDescription, kpis: calculateKpis(dataset, departmentSummaries), departments: departmentSummaries, pendingDecisions: dataset.pendingDecisions, activeTasks: dataset.activeTasks, overdueTasks: dataset.overdueTasks, activeDelegations: dataset.activeDelegations, criticalAlerts: dataset.criticalAlerts };
}

export function filterDepartments(departments: ExecutiveDepartmentSummary[], filter: ExecutiveFilter): ExecutiveDepartmentSummary[] {
  return departments.filter((d) => {
    if (filter.campusId && d.campusId !== filter.campusId) return false;
    if (filter.departmentId && d.departmentId !== filter.departmentId) return false;
    if (filter.search && !d.departmentName.toLowerCase().includes(filter.search.toLowerCase())) return false;
    return true;
  });
}

export function paginate<T>(items: T[], page = 1, pageSize = 20): PaginatedResult<T> {
  const safePage = Math.max(1, Math.floor(page));
  const safePageSize = Math.max(1, Math.min(100, Math.floor(pageSize)));
  const start = (safePage - 1) * safePageSize;
  return { items: items.slice(start, start + safePageSize), page: safePage, pageSize: safePageSize, total: items.length, totalPages: Math.ceil(items.length / safePageSize) };
}