import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  issueStudentIdCard,
  revokeStudentIdCard,
  SisIdCardError,
  verifyStudentIdToken,
} from './id-cards/student-id-card.service.ts';
import {
  confirmStudentImport,
  previewStudentImport,
  SisImportError,
} from './import/student-import.service.ts';
import {
  requestLifecycleTransition,
  reviewLifecycleRequest,
  SisLifecycleError,
} from './lifecycle/student-lifecycle.service.ts';
import {
  resolveStudentDirectory,
  searchSisStudents,
} from './student-information.search.ts';
import { ensureSisSlice } from './student-information.types.ts';
import {
  isLifecycleAction,
  parsePagination,
  validateContactUpdatePayload,
} from './student-information.validation.ts';
import {
  requestStudentTransfer,
  reviewStudentTransfer,
  SisTransferError,
} from './transfers/student-transfer.service.ts';

function getStaffCampusScope(req: Request): string[] | undefined {
  const user = req.staffUser;
  if (!user) return [];
  if (user.role === 'ADMIN' || user.role === 'PRINCIPAL' || user.role === 'REGISTRAR') {
    return undefined;
  }
  const campusIds = (user as { campusIds?: string[]; campusId?: string }).campusIds;
  if (Array.isArray(campusIds) && campusIds.length > 0) return campusIds;
  if (user.campusId) return [user.campusId];
  return undefined;
}

function handleSisError(res: Response, err: unknown, fallback: string) {
  if (
    err instanceof SisLifecycleError ||
    err instanceof SisTransferError ||
    err instanceof SisIdCardError ||
    err instanceof SisImportError
  ) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  res.status(500).json({
    success: false,
    error: err instanceof Error ? err.message : fallback,
  });
}

export const publicStudentIdVerifyRouter = Router();

publicStudentIdVerifyRouter.get('/:token', (req: Request, res: Response) => {
  const store = getDb();
  const verification = verifyStudentIdToken(store, String(req.params.token ?? ''));
  if (!verification) {
    res.status(404).json({
      success: false,
      error: 'Student ID card verification token was not found.',
    });
    return;
  }
  res.json({ success: true, data: verification });
});

const router = Router();
router.use(requireAuth);

router.get(
  '/students',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_SEARCH),
  (req: Request, res: Response) => {
    const store = getDb();
    const { page, pageSize } = parsePagination({
      page: req.query.page,
      pageSize: req.query.pageSize,
    });
    const result = searchSisStudents(store, {
      search: String(req.query.search ?? ''),
      status: String(req.query.status ?? 'ALL'),
      campusId: String(req.query.campusId ?? 'ALL'),
      programmeId: String(req.query.programmeId ?? 'ALL'),
      intake: String(req.query.intake ?? ''),
      allowedCampusIds: getStaffCampusScope(req),
      page,
      pageSize,
    });
    res.json({ success: true, data: result });
  }
);

router.get(
  '/students/:studentKey',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_VIEW),
  (req: Request, res: Response) => {
    const store = getDb();
    const key = String(req.params.studentKey ?? '').trim();
    const student = resolveStudentDirectory(store).find(
      (s) => s.studentKey === key || s.registrationNumber.toUpperCase() === key.toUpperCase()
    );
    if (!student) {
      res.status(404).json({ success: false, error: 'Student record not found.' });
      return;
    }
    const scope = getStaffCampusScope(req);
    if (scope && !scope.includes(student.campusId)) {
      res.status(403).json({ success: false, error: 'Student is outside your campus scope.' });
      return;
    }
    const slice = ensureSisSlice(store);
    res.json({
      success: true,
      data: {
        student,
        statusHistory: slice.statusHistory.filter((h) => h.studentKey === student.studentKey),
        transferHistory: slice.transferHistory.filter((h) => h.studentKey === student.studentKey),
        idCards: slice.idCards.filter((c) => c.studentKey === student.studentKey),
      },
    });
  }
);

router.patch(
  '/students/:studentKey/contact',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_CONTACT_EDIT),
  (req: Request, res: Response) => {
    const validation = validateContactUpdatePayload(
      (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>
    );
    if (!validation.ok) {
      res.status(400).json({ success: false, error: validation.error });
      return;
    }

    const store = getDb();
    const key = String(req.params.studentKey ?? '').trim();
    const student = resolveStudentDirectory(store).find(
      (s) => s.studentKey === key || s.registrationNumber.toUpperCase() === key.toUpperCase()
    );
    if (!student) {
      res.status(404).json({ success: false, error: 'Student record not found.' });
      return;
    }
    const scope = getStaffCampusScope(req);
    if (scope && !scope.includes(student.campusId)) {
      res.status(403).json({ success: false, error: 'Student is outside your campus scope.' });
      return;
    }

    const slice = ensureSisSlice(store);
    const now = new Date().toISOString();
    const prev = slice.studentOverrides[student.studentKey];
    slice.studentOverrides[student.studentKey] = {
      studentKey: student.studentKey,
      registrationNumber: student.registrationNumber, // Strictly immutable
      fullName: student.fullName,
      status: student.status,
      campusId: student.campusId,
      programmeId: student.programmeId,
      programmeName: student.programmeName,
      intake: student.intake,
      phoneNumber: validation.updates.phoneNumber ?? prev?.phoneNumber ?? student.phoneNumber,
      email: validation.updates.email ?? prev?.email ?? student.email,
      address: validation.updates.address ?? prev?.address ?? student.address,
      emergencyContactName:
        validation.updates.emergencyContactName ??
        prev?.emergencyContactName ??
        student.emergencyContactName,
      emergencyContactPhone:
        validation.updates.emergencyContactPhone ??
        prev?.emergencyContactPhone ??
        student.emergencyContactPhone,
      updatedAt: now,
    };

    const staff = req.staffUser!;
    slice.auditLogs.unshift({
      id: `sisaud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      studentKey: student.studentKey,
      registrationNumber: student.registrationNumber,
      campusId: student.campusId,
      action: 'CONTACT_UPDATED',
      detail: `Updated fields: ${Object.keys(validation.updates).join(', ')}`,
      actorId: staff.id,
      actorName: staff.fullName,
      createdAt: now,
    });
    saveDb(store);

    res.json({ success: true, data: slice.studentOverrides[student.studentKey] });
  }
);

router.get(
  '/lifecycle/requests',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_LIFECYCLE_VIEW),
  (req: Request, res: Response) => {
    const store = getDb();
    const slice = ensureSisSlice(store);
    const scope = getStaffCampusScope(req);
    const items = scope
      ? slice.lifecycleRequests.filter((r) => scope.includes(r.campusId))
      : slice.lifecycleRequests;
    res.json({ success: true, data: items });
  }
);

router.post(
  '/lifecycle/requests',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_LIFECYCLE_REQUEST),
  (req: Request, res: Response) => {
    try {
      const actionRaw = String(req.body?.action ?? '').trim().toUpperCase();
      if (!isLifecycleAction(actionRaw)) {
        res.status(400).json({
          success: false,
          error: 'Action must be one of DEFER, RESUME, SUSPEND, REINSTATE, WITHDRAW, or COMPLETE.',
        });
        return;
      }
      const store = getDb();
      const staff = req.staffUser!;
      const created = requestLifecycleTransition(store, {
        studentKey: String(req.body?.studentKey ?? '').trim(),
        action: actionRaw,
        reason: String(req.body?.reason ?? ''),
        expectedReturnDate: req.body?.expectedReturnDate
          ? String(req.body.expectedReturnDate)
          : null,
        actorId: staff.id,
        actorName: staff.fullName,
      });
      saveDb(store);
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleSisError(res, err, 'Failed to request lifecycle transition.');
    }
  }
);

router.post(
  '/lifecycle/requests/:requestId/review',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_LIFECYCLE_APPROVE),
  (req: Request, res: Response) => {
    try {
      const decision = String(req.body?.decision ?? '').trim().toUpperCase();
      if (decision !== 'APPROVED' && decision !== 'REJECTED') {
        res.status(400).json({ success: false, error: 'Decision must be APPROVED or REJECTED.' });
        return;
      }
      const store = getDb();
      const staff = req.staffUser!;
      const updated = reviewLifecycleRequest(store, {
        requestId: String(req.params.requestId),
        decision,
        reviewNotes: req.body?.reviewNotes ? String(req.body.reviewNotes) : undefined,
        actorId: staff.id,
        actorName: staff.fullName,
      });
      saveDb(store);
      res.json({ success: true, data: updated });
    } catch (err) {
      handleSisError(res, err, 'Failed to review lifecycle request.');
    }
  }
);

router.get(
  '/transfers',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_TRANSFER_VIEW),
  (req: Request, res: Response) => {
    const store = getDb();
    const slice = ensureSisSlice(store);
    const scope = getStaffCampusScope(req);
    const requests = scope
      ? slice.transferRequests.filter(
          (r) => scope.includes(r.fromCampusId) || scope.includes(r.toCampusId)
        )
      : slice.transferRequests;
    const history = scope
      ? slice.transferHistory.filter(
          (h) => scope.includes(h.fromCampusId) || scope.includes(h.toCampusId)
        )
      : slice.transferHistory;
    res.json({ success: true, data: { requests, history } });
  }
);

router.post(
  '/transfers',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_TRANSFER_REQUEST),
  (req: Request, res: Response) => {
    try {
      const store = getDb();
      const staff = req.staffUser!;
      const created = requestStudentTransfer(store, {
        studentKey: String(req.body?.studentKey ?? '').trim(),
        toCampusId: String(req.body?.toCampusId ?? '').trim(),
        toProgrammeId: String(req.body?.toProgrammeId ?? '').trim(),
        toProgrammeName: req.body?.toProgrammeName
          ? String(req.body.toProgrammeName)
          : undefined,
        toIntake: String(req.body?.toIntake ?? '').trim(),
        reason: String(req.body?.reason ?? ''),
        actorId: staff.id,
        actorName: staff.fullName,
      });
      saveDb(store);
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleSisError(res, err, 'Failed to create transfer request.');
    }
  }
);

router.post(
  '/transfers/:transferId/review',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_TRANSFER_APPROVE),
  (req: Request, res: Response) => {
    try {
      const decision = String(req.body?.decision ?? '').trim().toUpperCase();
      if (decision !== 'APPROVED' && decision !== 'REJECTED') {
        res.status(400).json({ success: false, error: 'Decision must be APPROVED or REJECTED.' });
        return;
      }
      const store = getDb();
      const staff = req.staffUser!;
      const result = reviewStudentTransfer(store, {
        transferId: String(req.params.transferId),
        decision,
        reviewNotes: req.body?.reviewNotes ? String(req.body.reviewNotes) : undefined,
        actorId: staff.id,
        actorName: staff.fullName,
      });
      saveDb(store);
      res.json({ success: true, data: result });
    } catch (err) {
      handleSisError(res, err, 'Failed to review transfer request.');
    }
  }
);

router.get(
  '/id-cards',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_VIEW),
  (req: Request, res: Response) => {
    const store = getDb();
    const slice = ensureSisSlice(store);
    const scope = getStaffCampusScope(req);
    const items = scope
      ? slice.idCards.filter((c) => scope.includes(c.campusId))
      : slice.idCards;
    res.json({ success: true, data: items });
  }
);

router.post(
  '/id-cards',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_ID_CARD_ISSUE),
  (req: Request, res: Response) => {
    try {
      const store = getDb();
      const staff = req.staffUser!;
      const card = issueStudentIdCard(store, {
        studentKey: String(req.body?.studentKey ?? '').trim(),
        validityMonths: req.body?.validityMonths ? Number(req.body.validityMonths) : 12,
        actorId: staff.id,
        actorName: staff.fullName,
      });
      saveDb(store);
      res.status(201).json({ success: true, data: card });
    } catch (err) {
      handleSisError(res, err, 'Failed to issue student ID card.');
    }
  }
);

router.post(
  '/id-cards/:cardId/revoke',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_ID_CARD_REVOKE),
  (req: Request, res: Response) => {
    try {
      const store = getDb();
      const staff = req.staffUser!;
      const card = revokeStudentIdCard(store, {
        cardId: String(req.params.cardId),
        reason: String(req.body?.reason ?? 'Revoked by Academic Registry'),
        actorId: staff.id,
        actorName: staff.fullName,
      });
      saveDb(store);
      res.json({ success: true, data: card });
    } catch (err) {
      handleSisError(res, err, 'Failed to revoke student ID card.');
    }
  }
);

router.post(
  '/import/preview',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_IMPORT),
  (req: Request, res: Response) => {
    try {
      const csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';
      const result = previewStudentImport(getDb(), csvText);
      res.json({ success: true, data: result });
    } catch (err) {
      handleSisError(res, err, 'Failed to preview student CSV import.');
    }
  }
);

router.post(
  '/import/confirm',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_IMPORT),
  (req: Request, res: Response) => {
    try {
      const store = getDb();
      const staff = req.staffUser!;
      const result = confirmStudentImport(store, {
        batchId: String(req.body?.importBatchId ?? ''),
        csvText: typeof req.body?.csvText === 'string' ? req.body.csvText : '',
        actorId: staff.id,
        actorName: staff.fullName,
      });
      saveDb(store);
      res.status(result.idempotentReplay ? 200 : 201).json({ success: true, data: result });
    } catch (err) {
      handleSisError(res, err, 'Failed to confirm student CSV import.');
    }
  }
);

router.get(
  '/audit',
  requirePermission(STAFF_PERMISSIONS.SIS_STUDENT_AUDIT_VIEW),
  (req: Request, res: Response) => {
    const store = getDb();
    const slice = ensureSisSlice(store);
    const scope = getStaffCampusScope(req);
    const items = scope
      ? slice.auditLogs.filter((l) => !l.campusId || scope.includes(l.campusId))
      : slice.auditLogs;
    res.json({ success: true, data: items.slice(0, 200) });
  }
);

export default router;
