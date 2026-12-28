import type { PortalDatabase } from '../../data/store.ts';
import {
  ensureSisSlice,
  type StudentLifecycleStatus,
} from './student-information.types.ts';
import { ALLOWED_LIFECYCLE_STATUSES } from './student-information.validation.ts';

export interface SisDirectoryRecord {
  studentKey: string;
  registrationNumber: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  maskedIdentifier: string;
  campusId: string;
  campusName: string;
  programmeId: string;
  programmeName: string;
  intake: string;
  status: StudentLifecycleStatus;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}

export function maskStudentIdentifier(raw: string | null | undefined): string {
  const cleaned = String(raw ?? '').trim();
  if (!cleaned) return '****';
  if (cleaned.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, cleaned.length - 4))}${cleaned.slice(-4)}`;
}

function normalizeStatus(raw: string | undefined): StudentLifecycleStatus {
  const upper = String(raw ?? 'ACTIVE').trim().toUpperCase();
  if (ALLOWED_LIFECYCLE_STATUSES.has(upper as StudentLifecycleStatus)) {
    return upper as StudentLifecycleStatus;
  }
  if (upper === 'APPROVED' || upper === 'ENROLLED') return 'ACTIVE';
  if (upper === 'PENDING') return 'ADMITTED';
  return 'ACTIVE';
}

export function resolveStudentDirectory(store: PortalDatabase): SisDirectoryRecord[] {
  const slice = ensureSisSlice(store);
  const byKey = new Map<string, SisDirectoryRecord>();
  const campusLookup = new Map(store.campuses.map((c) => [c.id, c.name]));

  for (const reg of store.registrations ?? []) {
    const legacy = reg as unknown as {
      role?: string;
      studentIdNumber?: string;
      courseId?: string;
      courseName?: string;
      intake?: string;
      guardianName?: string;
      guardianPhone?: string;
      nationalId?: string;
      idNumber?: string;
    };
    const isStudent =
      reg.category === 'STUDENT' ||
      reg.proposedRole?.toUpperCase() === 'STUDENT' ||
      legacy.role?.toLowerCase() === 'student';
    if (!isStudent) continue;

    const key = reg.id;
    const regNo = (reg.registrationNumber || legacy.studentIdNumber || reg.id)
      .trim()
      .toUpperCase();
    const override = slice.studentOverrides[key];
    const campusId = override?.campusId ?? reg.campusId ?? 'cmp-nairobi';
    const maskedId = reg.identificationNumberMasked
      ? reg.identificationNumberMasked
      : maskStudentIdentifier(legacy.nationalId || legacy.idNumber || regNo);

    byKey.set(key, {
      studentKey: key,
      registrationNumber: override?.registrationNumber ?? regNo,
      fullName: override?.fullName ?? reg.fullName,
      email: override?.email ?? reg.email,
      phoneNumber: override?.phoneNumber ?? reg.phone ?? '',
      maskedIdentifier: maskedId,
      campusId,
      campusName: String(campusLookup.get(campusId) ?? reg.campusName ?? campusId),
      programmeId: override?.programmeId ?? legacy.courseId ?? reg.departmentId ?? 'prog-general',
      programmeName:
        override?.programmeName ?? legacy.courseName ?? reg.departmentName ?? 'Academic Programme',
      intake: override?.intake ?? legacy.intake ?? 'Current Intake',
      status: override?.status ?? normalizeStatus(reg.status),
      address: override?.address,
      emergencyContactName: override?.emergencyContactName ?? legacy.guardianName,
      emergencyContactPhone: override?.emergencyContactPhone ?? legacy.guardianPhone,
    });
  }

  for (const [key, ov] of Object.entries(slice.studentOverrides)) {
    if (byKey.has(key)) continue;
    byKey.set(key, {
      studentKey: key,
      registrationNumber: ov.registrationNumber,
      fullName: ov.fullName ?? ov.registrationNumber,
      email: ov.email ?? '',
      phoneNumber: ov.phoneNumber ?? '',
      maskedIdentifier: maskStudentIdentifier(ov.registrationNumber),
      campusId: ov.campusId,
      campusName: String(campusLookup.get(ov.campusId) ?? ov.campusId),
      programmeId: ov.programmeId,
      programmeName: ov.programmeName,
      intake: ov.intake,
      status: ov.status,
      address: ov.address,
      emergencyContactName: ov.emergencyContactName,
      emergencyContactPhone: ov.emergencyContactPhone,
    });
  }

  return Array.from(byKey.values());
}

export function searchSisStudents(
  store: PortalDatabase,
  options: {
    search?: string;
    status?: string;
    campusId?: string;
    programmeId?: string;
    intake?: string;
    allowedCampusIds?: readonly string[];
    page?: number;
    pageSize?: number;
  }
): { items: SisDirectoryRecord[]; total: number; page: number; pageSize: number } {
  const all = resolveStudentDirectory(store);
  const query = String(options.search ?? '').trim().toLowerCase();
  const statusFilter = String(options.status ?? '').trim().toUpperCase();
  const campusFilter = String(options.campusId ?? '').trim();
  const programmeFilter = String(options.programmeId ?? '').trim();
  const intakeFilter = String(options.intake ?? '').trim().toLowerCase();
  const hasCampusScope =
    Array.isArray(options.allowedCampusIds) && options.allowedCampusIds.length > 0;
  const scopeSet = hasCampusScope ? new Set(options.allowedCampusIds) : null;

  const filtered = all.filter((s) => {
    if (scopeSet && !scopeSet.has(s.campusId)) return false;
    if (campusFilter && campusFilter !== 'ALL' && s.campusId !== campusFilter) return false;
    if (statusFilter && statusFilter !== 'ALL' && s.status !== statusFilter) return false;
    if (programmeFilter && programmeFilter !== 'ALL' && s.programmeId !== programmeFilter) return false;
    if (intakeFilter && !s.intake.toLowerCase().includes(intakeFilter)) return false;
    if (query) {
      return (
        s.fullName.toLowerCase().includes(query) ||
        s.registrationNumber.toLowerCase().includes(query) ||
        s.programmeName.toLowerCase().includes(query) ||
        s.intake.toLowerCase().includes(query)
      );
    }
    return true;
  });

  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 25));
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageSize,
  };
}
