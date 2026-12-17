import crypto from 'node:crypto';
import { getDb, saveDb } from '../../data/store.ts';
import type { AttendanceSessionRecord } from '../teaching/teaching.types.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import type {
  QrActor,
  QrCodeRecord,
  QrCodeStatus,
  QrCodeType,
  QrScanLogRecord,
  QrScanStatus,
} from './qr.types.ts';

export class QrHttpError extends Error {
  statusCode: number;
  code?: string;

  constructor(statusCode: number, message: string, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const QR_CODE_TYPES: readonly QrCodeType[] = [
  'STUDENT_ID',
  'STAFF_ID',
  'CLASS_ATTENDANCE',
  'EXAMINATION',
  'EVENT',
  'LIBRARY',
  'DOCUMENT_VERIFICATION',
  'ASSET',
] as const;

export function createQrToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashQrToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export function isValidQrToken(token: unknown): token is string {
  return (
    typeof token === 'string' &&
    token.length >= 20 &&
    token.length <= 200 &&
    /^[A-Za-z0-9_-]+$/.test(token)
  );
}

function nowIso(): string {
  return new Date().toISOString();
}

function nextId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function sanitizeQrMetadata(qr: QrCodeRecord) {
  const isTimeExpired =
    qr.status === 'ACTIVE' &&
    Boolean(qr.expiresAt && new Date(qr.expiresAt).getTime() < Date.now());
  return {
    id: qr.id,
    code: qr.code,
    type: qr.type,
    status: isTimeExpired ? ('EXPIRED' as QrCodeStatus) : qr.status,
    ownerUserId: qr.ownerUserId,
    ownerLabel: qr.ownerLabel,
    referenceId: qr.referenceId,
    referenceType: qr.referenceType,
    label: qr.label,
    metadataJson: qr.metadataJson,
    expiresAt: qr.expiresAt,
    revokedAt: qr.revokedAt,
    revokedById: qr.revokedById,
    createdById: qr.createdById,
    createdByName: qr.createdByName,
    createdAt: qr.createdAt,
    updatedAt: qr.updatedAt,
    lastScannedAt: qr.lastScannedAt,
  };
}

function recomputeAttendanceSessionStats(session: AttendanceSessionRecord): void {
  const total = session.records.length;
  const present = session.records.filter((r) => r.status === 'PRESENT').length;
  const late = session.records.filter((r) => r.status === 'LATE').length;
  const absent = session.records.filter((r) => r.status === 'ABSENT').length;
  const excused = session.records.filter((r) => r.status === 'EXCUSED').length;
  session.totalStudents = total;
  session.presentCount = present;
  session.lateCount = late;
  session.absentCount = absent;
  session.excusedCount = excused;
  session.attendanceRate =
    total > 0 ? Math.round(((present + excused + late * 0.5) / total) * 100) : 100;
}

function logQrScan(
  db: ReturnType<typeof getDb>,
  entry: Omit<QrScanLogRecord, 'id' | 'scannedAt'>
): QrScanLogRecord {
  const log: QrScanLogRecord = {
    id: nextId('qrlog'),
    ...entry,
    scannedAt: nowIso(),
  };
  db.qrScanLogs.unshift(log);
  if (db.qrScanLogs.length > 500) {
    db.qrScanLogs = db.qrScanLogs.slice(0, 500);
  }
  return log;
}

function assertCanGenerateType(actor: QrActor, type: QrCodeType): void {
  if (actor.isStudent) {
    throw new QrHttpError(403, 'Students cannot mint institutional QR codes.', 'FORBIDDEN');
  }
  const role = actor.role.toUpperCase();
  if (role === 'ADMIN' || role === 'PRINCIPAL' || role === 'REGISTRAR') {
    return;
  }
  if (type === 'CLASS_ATTENDANCE') {
    if (
      role === 'LECTURER' ||
      role === 'HOD' ||
      actor.permissions.includes(STAFF_PERMISSIONS.ATTENDANCE_MARK)
    ) {
      return;
    }
  }
  if (type === 'EXAMINATION') {
    if (
      role === 'EXAMINATIONS_OFFICER' ||
      role === 'HOD' ||
      role === 'INVIGILATOR' ||
      actor.permissions.includes(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE) ||
      actor.permissions.includes(STAFF_PERMISSIONS.INVIGILATE_SESSIONS)
    ) {
      return;
    }
  }
  if (type === 'EVENT') {
    if (
      role === 'COMMUNICATIONS_OFFICER' ||
      role === 'STUDENT_AFFAIRS' ||
      actor.permissions.includes('event.create') ||
      actor.permissions.includes('event.checkin')
    ) {
      return;
    }
  }
  if (type === 'LIBRARY') {
    if (
      role === 'LIBRARIAN' ||
      actor.permissions.includes('library.catalogue.manage')
    ) {
      return;
    }
  }
  if (type === 'ASSET') {
    if (
      role === 'IT_SUPPORT' ||
      role === 'ICT_TECHNICIAN' ||
      role === 'PROCUREMENT_OFFICER' ||
      role === 'STORES_OFFICER' ||
      actor.permissions.includes('it.assets.manage') ||
      actor.permissions.includes('stores.inventory.manage')
    ) {
      return;
    }
  }
  if (type === 'DOCUMENT_VERIFICATION' || type === 'STUDENT_ID') {
    if (
      role === 'EXAMINATIONS_OFFICER' ||
      role === 'HOD' ||
      role === 'LIBRARIAN' ||
      role === 'ADMISSIONS_OFFICER' ||
      actor.permissions.includes(STAFF_PERMISSIONS.CERTIFICATES_ISSUE)
    ) {
      return;
    }
  }
  throw new QrHttpError(
    403,
    `Role ${actor.role} is not authorized to generate ${type} QR codes.`,
    'FORBIDDEN'
  );
}

function sanitizeMetadataInput(
  raw: Record<string, unknown> | undefined
): Record<string, string | number | boolean | null> {
  if (!raw || typeof raw !== 'object') return {};
  const blockedKeys = new Set([
    'password',
    'passwordhash',
    'nationalid',
    'idnumber',
    'feebalance',
    'balancekes',
    'token',
    'secret',
  ]);
  const out: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (blockedKeys.has(k.toLowerCase())) continue;
    if (
      typeof v === 'string' ||
      typeof v === 'number' ||
      typeof v === 'boolean' ||
      v === null
    ) {
      out[k.slice(0, 48)] = typeof v === 'string' ? v.slice(0, 160) : v;
    }
  }
  return out;
}

function allocateQrHumanCode(db: ReturnType<typeof getDb>, type: QrCodeType): string {
  const prefixMap: Record<QrCodeType, string> = {
    STUDENT_ID: 'STU',
    STAFF_ID: 'STF',
    CLASS_ATTENDANCE: 'ATT',
    EXAMINATION: 'EXM',
    EVENT: 'EVT',
    LIBRARY: 'LIB',
    DOCUMENT_VERIFICATION: 'DOC',
    ASSET: 'AST',
  };
  const nextNum = db.qrCodes.length + 1;
  return `HTQR-${prefixMap[type]}-2026-${String(nextNum).padStart(4, '0')}`;
}

export const qrService = {
  createQrCode(
    input: {
      type: QrCodeType;
      ownerUserId?: string | null;
      ownerLabel?: string | null;
      referenceId?: string | null;
      referenceType?: string | null;
      label?: string;
      expiresInMinutes?: number | null;
      metadataJson?: Record<string, unknown>;
    },
    actor: QrActor
  ) {
    const type = String(input.type || '').toUpperCase() as QrCodeType;
    if (!QR_CODE_TYPES.includes(type)) {
      throw new QrHttpError(400, 'Invalid QR code type specified.', 'INVALID_TYPE');
    }

    assertCanGenerateType(actor, type);

    const db = getDb();
    const label = String(input.label || '').trim();
    if (!label) {
      throw new QrHttpError(400, 'QR label is required.', 'MISSING_LABEL');
    }

    if (type === 'CLASS_ATTENDANCE') {
      if (!input.referenceId) {
        throw new QrHttpError(400, 'Attendance session referenceId is required.');
      }
      const session = db.attendanceSessions.find((s) => s.id === input.referenceId);
      if (!session) {
        throw new QrHttpError(404, 'Target attendance session not found.');
      }
      if (session.locked) {
        throw new QrHttpError(409, 'Cannot generate QR code for a locked attendance session.');
      }
    }

    const token = createQrToken();
    const tokenHash = hashQrToken(token);
    const now = nowIso();
    const defaultExpiryMinutes =
      type === 'CLASS_ATTENDANCE'
        ? db.attendancePolicy?.qrValidityMinutes || 10
        : input.expiresInMinutes ?? null;
    const expiresAt =
      typeof defaultExpiryMinutes === 'number' && defaultExpiryMinutes > 0
        ? new Date(Date.now() + defaultExpiryMinutes * 60_000).toISOString()
        : null;

    const record: QrCodeRecord = {
      id: nextId('qr'),
      code: allocateQrHumanCode(db, type),
      type,
      status: 'ACTIVE',
      tokenHash,
      ownerUserId: input.ownerUserId ? String(input.ownerUserId).trim() : null,
      ownerLabel: input.ownerLabel ? String(input.ownerLabel).trim() : null,
      referenceId: input.referenceId ? String(input.referenceId).trim() : null,
      referenceType: input.referenceType ? String(input.referenceType).trim() : null,
      label: label.slice(0, 140),
      metadataJson: sanitizeMetadataInput(input.metadataJson),
      expiresAt,
      revokedAt: null,
      revokedById: null,
      createdById: actor.id,
      createdByName: actor.name,
      createdAt: now,
      updatedAt: now,
      lastScannedAt: null,
    };

    db.qrCodes.unshift(record);
    saveDb(db);

    // Return raw token ONCE at issuance; never persisted in store/DB
    return {
      qrCode: sanitizeQrMetadata(record),
      token,
      expiresAt,
    };
  },

  listQrCodes(
    actor: QrActor,
    filters?: { type?: string; status?: string; search?: string }
  ) {
    const db = getDb();
    let items = db.qrCodes.map(sanitizeQrMetadata);

    if (actor.isStudent) {
      const reg = (actor.registrationNumber || '').toUpperCase();
      items = items.filter(
        (q) =>
          (q.ownerUserId || '').toUpperCase() === reg ||
          (q.referenceId || '').toUpperCase() === reg
      );
    }

    if (filters?.type && filters.type !== 'ALL') {
      const t = filters.type.toUpperCase();
      items = items.filter((q) => q.type === t);
    }
    if (filters?.status && filters.status !== 'ALL') {
      const st = filters.status.toUpperCase();
      items = items.filter((q) => q.status === st);
    }
    if (filters?.search && filters.search.trim()) {
      const needle = filters.search.trim().toLowerCase();
      items = items.filter(
        (q) =>
          q.code.toLowerCase().includes(needle) ||
          q.label.toLowerCase().includes(needle) ||
          (q.ownerUserId || '').toLowerCase().includes(needle) ||
          (q.ownerLabel || '').toLowerCase().includes(needle) ||
          (q.referenceId || '').toLowerCase().includes(needle)
      );
    }

    const recentScans = actor.isStudent
      ? db.qrScanLogs.filter((l) => l.scannedById === actor.id).slice(0, 40)
      : db.qrScanLogs.slice(0, 60);

    const categoryCounts = QR_CODE_TYPES.map((type) => ({
      type,
      total: items.filter((i) => i.type === type).length,
      active: items.filter((i) => i.type === type && i.status === 'ACTIVE').length,
    }));

    return {
      summary: {
        totalCodes: items.length,
        activeCodes: items.filter((i) => i.status === 'ACTIVE').length,
        revokedCodes: items.filter((i) => i.status === 'REVOKED').length,
        expiredCodes: items.filter((i) => i.status === 'EXPIRED').length,
        totalScans: recentScans.length,
        successfulScans: recentScans.filter((s) => s.status === 'SUCCESS').length,
        blockedScans: recentScans.filter((s) => s.status !== 'SUCCESS').length,
      },
      categoryCounts,
      qrCodes: items,
      recentScanLogs: recentScans,
    };
  },

  getQrById(id: string, actor: QrActor) {
    const db = getDb();
    const record = db.qrCodes.find((q) => q.id === id);
    if (!record) {
      throw new QrHttpError(404, 'QR code record not found.');
    }
    if (actor.isStudent) {
      const reg = (actor.registrationNumber || '').toUpperCase();
      const owns =
        (record.ownerUserId || '').toUpperCase() === reg ||
        (record.referenceId || '').toUpperCase() === reg;
      if (!owns) {
        throw new QrHttpError(403, 'You can only view your own institutional QR code.');
      }
    }
    return sanitizeQrMetadata(record);
  },

  getQrHistory(id: string, actor: QrActor) {
    const meta = this.getQrById(id, actor);
    const db = getDb();
    const logs = db.qrScanLogs.filter((l) => l.qrCodeId === meta.id);
    return {
      qrCode: meta,
      scanLogs: logs,
    };
  },

  revokeQrCode(id: string, actor: QrActor, reason?: string) {
    if (actor.isStudent) {
      throw new QrHttpError(403, 'Only authorized staff can revoke institutional QR codes.');
    }
    const db = getDb();
    const record = db.qrCodes.find((q) => q.id === id);
    if (!record) {
      throw new QrHttpError(404, 'QR code record not found.');
    }
    assertCanGenerateType(actor, record.type);

    const now = nowIso();
    record.status = 'REVOKED';
    record.revokedAt = now;
    record.revokedById = actor.id;
    record.updatedAt = now;
    if (reason) {
      record.metadataJson = {
        ...record.metadataJson,
        revokedReason: reason.slice(0, 140),
      };
    }
    saveDb(db);
    return sanitizeQrMetadata(record);
  },

  renewQrCode(id: string, actor: QrActor, expiresInMinutes?: number | null) {
    if (actor.isStudent) {
      throw new QrHttpError(403, 'Only authorized staff can renew institutional QR codes.');
    }
    const db = getDb();
    const record = db.qrCodes.find((q) => q.id === id);
    if (!record) {
      throw new QrHttpError(404, 'QR code record not found.');
    }
    assertCanGenerateType(actor, record.type);

    const token = createQrToken();
    const now = nowIso();
    const defaultMins =
      record.type === 'CLASS_ATTENDANCE'
        ? expiresInMinutes ?? (db.attendancePolicy?.qrValidityMinutes || 10)
        : expiresInMinutes ?? null;
    record.tokenHash = hashQrToken(token);
    record.status = 'ACTIVE';
    record.revokedAt = null;
    record.revokedById = null;
    record.expiresAt =
      typeof defaultMins === 'number' && defaultMins > 0
        ? new Date(Date.now() + defaultMins * 60_000).toISOString()
        : null;
    record.updatedAt = now;
    saveDb(db);

    return {
      qrCode: sanitizeQrMetadata(record),
      token,
      expiresAt: record.expiresAt,
    };
  },

  getAuthorizedStudentQr(studentIdOrRegNo: string, actor: QrActor) {
    const db = getDb();
    const target = decodeURIComponent(String(studentIdOrRegNo || '')).trim().toUpperCase();
    if (!target) {
      throw new QrHttpError(400, 'Student registration number or ID is required.');
    }

    if (actor.isStudent) {
      const ownReg = (actor.registrationNumber || '').toUpperCase();
      if (!ownReg || (ownReg !== target && actor.id.toUpperCase() !== target)) {
        throw new QrHttpError(403, 'Students may only access their own Student ID QR code.');
      }
    }

    const regRecord = db.registrations.find(
      (r) =>
        (r.registrationNumber || '').toUpperCase() === target ||
        r.id.toUpperCase() === target
    );
    const resolvedReg = (regRecord?.registrationNumber || target).toUpperCase();

    let qr = db.qrCodes.find(
      (q) =>
        q.type === 'STUDENT_ID' &&
        ((q.ownerUserId || '').toUpperCase() === resolvedReg ||
          (q.referenceId || '').toUpperCase() === resolvedReg) &&
        q.status === 'ACTIVE'
    );

    if (!qr && regRecord) {
      const token = createQrToken();
      const now = nowIso();
      qr = {
        id: nextId('qr'),
        code: allocateQrHumanCode(db, 'STUDENT_ID'),
        type: 'STUDENT_ID',
        status: 'ACTIVE',
        tokenHash: hashQrToken(token),
        ownerUserId: resolvedReg,
        ownerLabel: regRecord.fullName,
        referenceId: resolvedReg,
        referenceType: 'Student',
        label: `Student ID Card — ${regRecord.fullName}`,
        metadataJson: {
          campus: regRecord.campusName || 'Nairobi Main Campus',
          programmeName: regRecord.studentDetails?.programme || 'HIGHTECH Programme',
        },
        expiresAt: null,
        revokedAt: null,
        revokedById: null,
        createdById: actor.id,
        createdByName: actor.name,
        createdAt: now,
        updatedAt: now,
        lastScannedAt: null,
      };
      db.qrCodes.unshift(qr);
      saveDb(db);
    }

    if (!qr) {
      throw new QrHttpError(404, `No Student ID QR found for ${target}.`);
    }

    return sanitizeQrMetadata(qr);
  },

  getAttendanceSessionQr(sessionId: string, actor: QrActor, expiresInMinutes?: number) {
    assertCanGenerateType(actor, 'CLASS_ATTENDANCE');
    const db = getDb();
    const session = db.attendanceSessions.find((s) => s.id === sessionId);
    if (!session) {
      throw new QrHttpError(404, 'Attendance session not found.');
    }
    if (session.locked) {
      throw new QrHttpError(409, 'Attendance session is already locked.');
    }

    const validityMins = Math.max(
      1,
      Number(expiresInMinutes || db.attendancePolicy?.qrValidityMinutes || 10)
    );
    const token = createQrToken();
    const tokenHash = hashQrToken(token);
    const now = nowIso();
    const expiresAt = new Date(Date.now() + validityMins * 60_000).toISOString();

    // Expire previous active attendance QRs for this session so only the latest displayed QR is live
    for (const existing of db.qrCodes) {
      if (
        existing.type === 'CLASS_ATTENDANCE' &&
        existing.referenceId === session.id &&
        existing.status === 'ACTIVE'
      ) {
        existing.status = 'EXPIRED';
        existing.updatedAt = now;
      }
    }

    const qr: QrCodeRecord = {
      id: nextId('qr'),
      code: allocateQrHumanCode(db, 'CLASS_ATTENDANCE'),
      type: 'CLASS_ATTENDANCE',
      status: 'ACTIVE',
      tokenHash,
      ownerUserId: session.lecturerId,
      ownerLabel: session.lecturerName,
      referenceId: session.id,
      referenceType: 'AttendanceSession',
      label: `Class Attendance — ${session.unitCode} (${session.sessionDate})`,
      metadataJson: {
        unitCode: session.unitCode,
        unitTitle: session.unitTitle,
        classGroupId: session.classGroupId,
        roomName: session.roomName,
        sessionDate: session.sessionDate,
      },
      expiresAt,
      revokedAt: null,
      revokedById: null,
      createdById: actor.id,
      createdByName: actor.name,
      createdAt: now,
      updatedAt: now,
      lastScannedAt: null,
    };

    db.qrCodes.unshift(qr);
    saveDb(db);

    return {
      qrCode: sanitizeQrMetadata(qr),
      token,
      expiresAt,
      session: {
        id: session.id,
        unitCode: session.unitCode,
        unitTitle: session.unitTitle,
        classGroupId: session.classGroupId,
        sessionDate: session.sessionDate,
        roomName: session.roomName,
      },
    };
  },

  scanQrCode(
    input: {
      token: string;
      purpose?: string;
      studentRegNo?: string;
      deviceInfo?: string;
      ipAddress?: string | null;
    },
    actor: QrActor
  ) {
    const db = getDb();
    const rawToken = typeof input.token === 'string' ? input.token.trim() : '';
    const purpose = String(input.purpose || 'GENERAL_SCAN').trim().slice(0, 60);
    const ipAddress = input.ipAddress ?? null;
    const deviceInfo = input.deviceInfo ? String(input.deviceInfo).slice(0, 120) : null;

    if (!isValidQrToken(rawToken)) {
      logQrScan(db, {
        qrCodeId: null,
        code: null,
        type: 'UNKNOWN',
        scannedById: actor.id,
        scannedByName: actor.name,
        scannedByRole: actor.role,
        purpose,
        status: 'INVALID',
        ipAddress,
        deviceInfo,
        detail: 'Malformed QR token format.',
        metadataJson: {},
      });
      saveDb(db);
      throw new QrHttpError(400, 'Invalid QR token format.', 'INVALID_TOKEN');
    }

    const tokenHash = hashQrToken(rawToken);
    const qr = db.qrCodes.find((q) => q.tokenHash === tokenHash);
    if (!qr) {
      logQrScan(db, {
        qrCodeId: null,
        code: null,
        type: 'UNKNOWN',
        scannedById: actor.id,
        scannedByName: actor.name,
        scannedByRole: actor.role,
        purpose,
        status: 'INVALID',
        ipAddress,
        deviceInfo,
        detail: 'Unrecognized QR token hash.',
        metadataJson: {},
      });
      saveDb(db);
      throw new QrHttpError(404, 'QR code not found or unrecognized.', 'QR_NOT_FOUND');
    }

    if (qr.status === 'REVOKED') {
      logQrScan(db, {
        qrCodeId: qr.id,
        code: qr.code,
        type: qr.type,
        scannedById: actor.id,
        scannedByName: actor.name,
        scannedByRole: actor.role,
        purpose,
        status: 'REVOKED',
        ipAddress,
        deviceInfo,
        detail: `Blocked scan of revoked QR ${qr.code}.`,
        metadataJson: {},
      });
      saveDb(db);
      throw new QrHttpError(410, 'This QR code has been revoked.', 'QR_REVOKED');
    }

    const isExpired =
      qr.status === 'EXPIRED' ||
      Boolean(qr.expiresAt && new Date(qr.expiresAt).getTime() < Date.now());
    if (isExpired) {
      qr.status = 'EXPIRED';
      qr.updatedAt = nowIso();
      logQrScan(db, {
        qrCodeId: qr.id,
        code: qr.code,
        type: qr.type,
        scannedById: actor.id,
        scannedByName: actor.name,
        scannedByRole: actor.role,
        purpose,
        status: 'EXPIRED',
        ipAddress,
        deviceInfo,
        detail: `Blocked scan of expired QR ${qr.code}.`,
        metadataJson: {},
      });
      saveDb(db);
      throw new QrHttpError(410, 'This QR code has expired.', 'QR_EXPIRED');
    }

    const now = nowIso();

    // Handle CLASS_ATTENDANCE
    if (qr.type === 'CLASS_ATTENDANCE') {
      if (!actor.isStudent) {
        logQrScan(db, {
          qrCodeId: qr.id,
          code: qr.code,
          type: qr.type,
          scannedById: actor.id,
          scannedByName: actor.name,
          scannedByRole: actor.role,
          purpose,
          status: 'UNAUTHORIZED',
          ipAddress,
          deviceInfo,
          detail: `Non-student role ${actor.role} attempted class attendance QR check-in.`,
          metadataJson: {},
        });
        saveDb(db);
        throw new QrHttpError(
          403,
          'Only authenticated students can check in using class attendance QR codes.',
          'STUDENT_ONLY'
        );
      }

      const studentRegNo = (actor.registrationNumber || input.studentRegNo || '').trim().toUpperCase();
      if (!studentRegNo) {
        logQrScan(db, {
          qrCodeId: qr.id,
          code: qr.code,
          type: qr.type,
          scannedById: actor.id,
          scannedByName: actor.name,
          scannedByRole: actor.role,
          purpose,
          status: 'UNAUTHORIZED',
          ipAddress,
          deviceInfo,
          detail: 'Student account missing registration number.',
          metadataJson: {},
        });
        saveDb(db);
        throw new QrHttpError(403, 'Student registration number is required for attendance check-in.');
      }

      const session = db.attendanceSessions.find((s) => s.id === qr.referenceId);
      if (!session) {
        throw new QrHttpError(404, 'Linked attendance session no longer exists.');
      }
      if (session.locked) {
        throw new QrHttpError(409, 'Attendance register for this class session is already locked.');
      }

      const inSessionRoster = session.records.some(
        (r) => r.studentRegNo.toUpperCase() === studentRegNo
      );
      const enrolledInCertModule = db.certificationState.moduleAssignments.some(
        (a) =>
          a.studentRegNo.toUpperCase() === studentRegNo &&
          (a.moduleCode.toUpperCase() === session.unitCode.toUpperCase() ||
            a.classId.toUpperCase() === session.classGroupId.toUpperCase())
      );

      if (session.records.length > 0 && !inSessionRoster && !enrolledInCertModule) {
        logQrScan(db, {
          qrCodeId: qr.id,
          code: qr.code,
          type: qr.type,
          scannedById: actor.id,
          scannedByName: actor.name,
          scannedByRole: actor.role,
          purpose,
          status: 'UNAUTHORIZED',
          ipAddress,
          deviceInfo,
          detail: `Student ${studentRegNo} is not enrolled in session ${session.unitCode}.`,
          metadataJson: { studentRegNo, sessionId: session.id },
        });
        saveDb(db);
        throw new QrHttpError(
          403,
          'You are not enrolled in this class attendance session.',
          'NOT_ENROLLED'
        );
      }

      const existingRec = session.records.find(
        (r) => r.studentRegNo.toUpperCase() === studentRegNo
      );
      if (
        existingRec &&
        existingRec.method === 'QR_CHECKIN' &&
        existingRec.status === 'PRESENT'
      ) {
        logQrScan(db, {
          qrCodeId: qr.id,
          code: qr.code,
          type: qr.type,
          scannedById: actor.id,
          scannedByName: actor.name,
          scannedByRole: actor.role,
          purpose,
          status: 'DUPLICATE',
          ipAddress,
          deviceInfo,
          detail: `Duplicate attendance scan blocked for ${studentRegNo} on ${session.unitCode}.`,
          metadataJson: { studentRegNo, sessionId: session.id },
        });
        saveDb(db);
        throw new QrHttpError(
          409,
          'Attendance already marked for this class session.',
          'ALREADY_MARKED'
        );
      }

      if (existingRec) {
        existingRec.status = 'PRESENT';
        existingRec.method = 'QR_CHECKIN';
        existingRec.arrivalTime = now.slice(11, 16);
        existingRec.remarks = `Checked in via Central QR (${qr.code})`;
        existingRec.markedAt = now;
      } else {
        session.records.push({
          id: `atr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          sessionId: session.id,
          studentRegNo,
          studentName: actor.name,
          status: 'PRESENT',
          method: 'QR_CHECKIN',
          arrivalTime: now.slice(11, 16),
          departureTime: null,
          remarks: `Checked in via Central QR (${qr.code})`,
          markedById: actor.id,
          markedByName: actor.name,
          markedAt: now,
        });
      }
      recomputeAttendanceSessionStats(session);

      const openCase = db.studentAbsenceCases.find(
        (c) =>
          c.attendanceSessionId === session.id &&
          c.studentRegNo.toUpperCase() === studentRegNo &&
          c.status === 'AWAITING_EXPLANATION'
      );
      if (openCase) {
        openCase.status = 'CLOSED';
        openCase.updatedAt = now;
      }

      qr.lastScannedAt = now;
      qr.updatedAt = now;
      const log = logQrScan(db, {
        qrCodeId: qr.id,
        code: qr.code,
        type: qr.type,
        scannedById: actor.id,
        scannedByName: actor.name,
        scannedByRole: actor.role,
        purpose: purpose || 'ATTENDANCE_CHECK_IN',
        status: 'SUCCESS',
        ipAddress,
        deviceInfo,
        detail: `Marked ${studentRegNo} PRESENT for ${session.unitCode} (${session.sessionDate}).`,
        metadataJson: { studentRegNo, sessionId: session.id, unitCode: session.unitCode },
      });
      saveDb(db);

      return {
        status: 'SUCCESS' as QrScanStatus,
        qrCode: sanitizeQrMetadata(qr),
        scanLog: log,
        attendance: {
          sessionId: session.id,
          unitCode: session.unitCode,
          unitTitle: session.unitTitle,
          sessionDate: session.sessionDate,
          studentRegNo,
          status: 'PRESENT',
          attendanceRate: session.attendanceRate,
        },
      };
    }

    // Handle EXAMINATION QR
    if (qr.type === 'EXAMINATION') {
      const canInvigilate =
        !actor.isStudent &&
        (actor.permissions.includes(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE) ||
          actor.permissions.includes(STAFF_PERMISSIONS.INVIGILATE_SESSIONS) ||
          actor.role.toUpperCase() === 'ADMIN' ||
          actor.role.toUpperCase() === 'EXAMINATIONS_OFFICER' ||
          actor.role.toUpperCase() === 'INVIGILATOR');
      if (!canInvigilate) {
        logQrScan(db, {
          qrCodeId: qr.id,
          code: qr.code,
          type: qr.type,
          scannedById: actor.id,
          scannedByName: actor.name,
          scannedByRole: actor.role,
          purpose,
          status: 'UNAUTHORIZED',
          ipAddress,
          deviceInfo,
          detail: `Unauthorized examination QR scan attempt by ${actor.role}.`,
          metadataJson: {},
        });
        saveDb(db);
        throw new QrHttpError(
          403,
          'Examination QR verification requires authorized invigilator or exam administrator permissions.',
          'FORBIDDEN'
        );
      }

      const session = db.certificationState.invigilatorSessions.find(
        (s) => s.id === qr.referenceId || s.sessionRef === qr.referenceId
      );
      const targetReg = String(
        input.studentRegNo || qr.ownerUserId || qr.metadataJson.studentRegNo || ''
      )
        .trim()
        .toUpperCase();
      const candidateRow =
        session && targetReg
          ? session.candidates.find((c) => c.studentRegNo.toUpperCase() === targetReg)
          : null;

      qr.lastScannedAt = now;
      qr.updatedAt = now;
      const log = logQrScan(db, {
        qrCodeId: qr.id,
        code: qr.code,
        type: qr.type,
        scannedById: actor.id,
        scannedByName: actor.name,
        scannedByRole: actor.role,
        purpose: purpose || 'EXAM_VERIFICATION',
        status: 'SUCCESS',
        ipAddress,
        deviceInfo,
        detail: `Verified examination QR ${qr.code}${targetReg ? ` for candidate ${targetReg}` : ''}.`,
        metadataJson: {
          sessionId: session?.id ?? qr.referenceId,
          studentRegNo: targetReg || null,
        },
      });
      saveDb(db);

      return {
        status: 'SUCCESS' as QrScanStatus,
        qrCode: sanitizeQrMetadata(qr),
        scanLog: log,
        verification: {
          type: 'EXAMINATION',
          verified: true,
          session: session
            ? {
                id: session.id,
                sessionRef: session.sessionRef,
                examTitle: session.examTitle,
                moduleCode: session.moduleCode,
                room: session.room,
                status: session.status,
              }
            : null,
          candidate: candidateRow
            ? {
                studentRegNo: candidateRow.studentRegNo,
                studentName: candidateRow.studentName,
                workstation: candidateRow.workstation,
                attendanceStatus: candidateRow.attendanceStatus,
                moduleAssigned: candidateRow.moduleAssigned,
                eligibleToSit: candidateRow.accountActive && candidateRow.emailVerified && candidateRow.moduleAssigned,
              }
            : null,
        },
      };
    }

    // Handle STUDENT_ID (safe institutional profile only, NO sensitive PII/fee balance)
    if (qr.type === 'STUDENT_ID') {
      const targetReg = (qr.ownerUserId || qr.referenceId || '').toUpperCase();
      if (actor.isStudent && (actor.registrationNumber || '').toUpperCase() !== targetReg) {
        logQrScan(db, {
          qrCodeId: qr.id,
          code: qr.code,
          type: qr.type,
          scannedById: actor.id,
          scannedByName: actor.name,
          scannedByRole: actor.role,
          purpose,
          status: 'UNAUTHORIZED',
          ipAddress,
          deviceInfo,
          detail: 'Student attempted to scan another student ID QR.',
          metadataJson: {},
        });
        saveDb(db);
        throw new QrHttpError(403, 'Students cannot verify other students ID cards.');
      }

      const sis = db.registrations.find(
        (r) => (r.registrationNumber || '').toUpperCase() === targetReg
      );
      const prog = db.certificationState.progressions.find(
        (p) => p.studentRegNo.toUpperCase() === targetReg
      );
      qr.lastScannedAt = now;
      qr.updatedAt = now;
      const log = logQrScan(db, {
        qrCodeId: qr.id,
        code: qr.code,
        type: qr.type,
        scannedById: actor.id,
        scannedByName: actor.name,
        scannedByRole: actor.role,
        purpose: purpose || 'STUDENT_ID_VERIFY',
        status: 'SUCCESS',
        ipAddress,
        deviceInfo,
        detail: `Verified Student ID QR for ${targetReg}.`,
        metadataJson: { studentRegNo: targetReg },
      });
      saveDb(db);

      return {
        status: 'SUCCESS' as QrScanStatus,
        qrCode: sanitizeQrMetadata(qr),
        scanLog: log,
        verification: {
          type: 'STUDENT_ID',
          verified: true,
          studentRegNo: targetReg,
          fullName: sis?.fullName || prog?.studentName || qr.ownerLabel || targetReg,
          programmeName: sis?.studentDetails?.programme || prog?.programmeName || 'HIGHTECH Programme',
          campusName: sis?.campusName || String(qr.metadataJson.campus || 'Nairobi Main Campus'),
          accountStatus: sis?.status || 'ACTIVE',
        },
      };
    }

    // Handle STAFF_ID
    if (qr.type === 'STAFF_ID') {
      if (actor.isStudent) {
        throw new QrHttpError(403, 'Staff ID verification is restricted to staff operators.');
      }
      const staff = db.staffAccounts.find(
        (s) => s.id === qr.referenceId || s.id === qr.ownerUserId
      );
      qr.lastScannedAt = now;
      qr.updatedAt = now;
      const log = logQrScan(db, {
        qrCodeId: qr.id,
        code: qr.code,
        type: qr.type,
        scannedById: actor.id,
        scannedByName: actor.name,
        scannedByRole: actor.role,
        purpose: purpose || 'STAFF_ID_VERIFY',
        status: 'SUCCESS',
        ipAddress,
        deviceInfo,
        detail: `Verified Staff ID QR ${qr.code}.`,
        metadataJson: { staffId: staff?.id ?? qr.referenceId },
      });
      saveDb(db);

      return {
        status: 'SUCCESS' as QrScanStatus,
        qrCode: sanitizeQrMetadata(qr),
        scanLog: log,
        verification: {
          type: 'STAFF_ID',
          verified: true,
          employeeNumber: staff?.employeeNumber || qr.referenceId,
          fullName: staff?.fullName || qr.ownerLabel,
          roleTitle: staff?.roleTitle || 'HIGHTECH Staff',
          department: staff?.department || 'Institutional Operations',
          campus: staff?.campus || 'Nairobi Main Campus',
          status: staff?.status || 'ACTIVE',
        },
      };
    }

    // Handle EVENT check-in
    if (qr.type === 'EVENT') {
      const event = db.collegeEvents.find((e) => e.id === qr.referenceId);
      const regNumber = (actor.registrationNumber || input.studentRegNo || '').trim().toUpperCase();
      if (event && regNumber) {
        const reg = db.collegeEventRegistrations.find(
          (r) =>
            r.eventId === event.id &&
            ((r.registrationNumber || '').toUpperCase() === regNumber ||
              (r.studentOrStaffNumber || '').toUpperCase() === regNumber ||
              r.email.toLowerCase() === actor.id.toLowerCase())
        );
        if (reg && reg.checkedIn) {
          logQrScan(db, {
            qrCodeId: qr.id,
            code: qr.code,
            type: qr.type,
            scannedById: actor.id,
            scannedByName: actor.name,
            scannedByRole: actor.role,
            purpose: purpose || 'EVENT_CHECKIN',
            status: 'DUPLICATE',
            ipAddress,
            deviceInfo,
            detail: `Duplicate event check-in blocked for ${regNumber}.`,
            metadataJson: { eventId: event.id },
          });
          saveDb(db);
          throw new QrHttpError(409, 'Attendee has already checked in to this event.', 'ALREADY_MARKED');
        }
        if (reg) {
          reg.checkedIn = true;
          reg.checkedInAt = now;
        }
      }
      qr.lastScannedAt = now;
      qr.updatedAt = now;
      const log = logQrScan(db, {
        qrCodeId: qr.id,
        code: qr.code,
        type: qr.type,
        scannedById: actor.id,
        scannedByName: actor.name,
        scannedByRole: actor.role,
        purpose: purpose || 'EVENT_CHECKIN',
        status: 'SUCCESS',
        ipAddress,
        deviceInfo,
        detail: `Event QR ${qr.code} checked in successfully.`,
        metadataJson: { eventId: event?.id ?? qr.referenceId },
      });
      saveDb(db);
      return {
        status: 'SUCCESS' as QrScanStatus,
        qrCode: sanitizeQrMetadata(qr),
        scanLog: log,
        verification: {
          type: 'EVENT',
          verified: true,
          eventId: event?.id ?? qr.referenceId,
          title: event?.title || qr.label,
        },
      };
    }

    // Handle DOCUMENT_VERIFICATION
    if (qr.type === 'DOCUMENT_VERIFICATION') {
      const cert = db.certificationState.certificates.find(
        (c) => c.serialNumber === qr.referenceId || c.id === qr.referenceId
      );
      const doc = db.documents.find(
        (d) => d.id === qr.referenceId || d.referenceNumber === qr.referenceId
      );
      qr.lastScannedAt = now;
      qr.updatedAt = now;
      const log = logQrScan(db, {
        qrCodeId: qr.id,
        code: qr.code,
        type: qr.type,
        scannedById: actor.id,
        scannedByName: actor.name,
        scannedByRole: actor.role,
        purpose: purpose || 'DOCUMENT_VERIFY',
        status: 'SUCCESS',
        ipAddress,
        deviceInfo,
        detail: `Verified institutional document QR ${qr.code} (${qr.referenceId || qr.label}).`,
        metadataJson: { referenceId: qr.referenceId },
      });
      saveDb(db);

      return {
        status: 'SUCCESS' as QrScanStatus,
        qrCode: sanitizeQrMetadata(qr),
        scanLog: log,
        verification: {
          type: 'DOCUMENT_VERIFICATION',
          verified: Boolean(cert ? cert.status === 'ISSUED' : doc ? doc.status !== 'REVOKED' : true),
          referenceId: qr.referenceId,
          title: cert?.qualificationTitle || doc?.title || qr.label,
          holderName: cert?.studentName || doc?.recipientLabel || qr.ownerLabel,
          status: cert?.status || doc?.status || 'VERIFIED',
        },
      };
    }

    // Handle LIBRARY & ASSET
    qr.lastScannedAt = now;
    qr.updatedAt = now;
    const log = logQrScan(db, {
      qrCodeId: qr.id,
      code: qr.code,
      type: qr.type,
      scannedById: actor.id,
      scannedByName: actor.name,
      scannedByRole: actor.role,
      purpose: purpose || `${qr.type}_SCAN`,
      status: 'SUCCESS',
      ipAddress,
      deviceInfo,
      detail: `Scanned ${qr.type} QR ${qr.code} (${qr.referenceId || qr.label}).`,
      metadataJson: { referenceId: qr.referenceId },
    });
    saveDb(db);

    return {
      status: 'SUCCESS' as QrScanStatus,
      qrCode: sanitizeQrMetadata(qr),
      scanLog: log,
      verification: {
        type: qr.type,
        verified: true,
        referenceId: qr.referenceId,
        label: qr.label,
        metadata: qr.metadataJson,
      },
    };
  },
};
