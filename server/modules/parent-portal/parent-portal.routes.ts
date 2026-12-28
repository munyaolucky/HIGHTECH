import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { requireAuth, requirePermission, requirePortalAuth } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { buildParentDashboard } from './parent-portal.repository.ts';
import {
  assertApprovedParentAccess,
  ParentPortalError,
  reviewParentLinkRequest,
  submitParentLinkRequest,
} from './parent-portal.service.ts';
import {
  ensureParentPortalSlice,
  type GuardianRelationship,
} from './parent-portal.types.ts';

const VALID_RELATIONSHIPS = new Set<GuardianRelationship>([
  'PARENT',
  'MOTHER',
  'FATHER',
  'GUARDIAN',
  'SPONSOR',
]);

function handleParentError(res: Response, err: unknown, fallback: string) {
  if (err instanceof ParentPortalError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  res.status(500).json({
    success: false,
    error: err instanceof Error ? err.message : fallback,
  });
}

const router = Router();

// Parent / Guardian self-service endpoints
router.get('/dashboard', requirePortalAuth, (req: Request, res: Response) => {
  const userId = req.portalUser?.uid ?? req.staffUser?.id;
  if (!userId) {
    res.status(401).json({ success: false, error: 'Authentication required.' });
    return;
  }
  const data = buildParentDashboard(getDb(), userId);
  res.json({ success: true, data });
});

router.post('/link-requests', requirePortalAuth, (req: Request, res: Response) => {
  try {
    const portal = req.portalUser;
    const staff = req.staffUser;
    const userId = portal?.uid ?? staff?.id;
    if (!userId) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }

    const relRaw = String(req.body?.relationship ?? 'PARENT').trim().toUpperCase() as GuardianRelationship;
    if (!VALID_RELATIONSHIPS.has(relRaw)) {
      res.status(400).json({ success: false, error: 'Invalid guardian relationship.' });
      return;
    }

    const store = getDb();
    const result = submitParentLinkRequest(store, {
      parentUserId: userId,
      parentName: portal?.fullName ?? staff?.fullName ?? 'Parent / Guardian',
      parentEmail: portal?.email ?? staff?.email ?? '',
      studentRegistrationNumber: String(req.body?.studentRegistrationNumber ?? ''),
      relationship: relRaw,
      notes: req.body?.notes ? String(req.body.notes) : undefined,
    });
    saveDb(store);

    // Return generic status so callers cannot probe whether a registration number exists.
    res.status(201).json({
      success: true,
      data: {
        id: result.request.id,
        studentRegistrationNumber: result.request.studentRegistrationNumber,
        status: result.request.status,
        relationship: result.request.relationship,
        requestedAt: result.request.requestedAt,
        message: result.message,
      },
    });
  } catch (err) {
    handleParentError(res, err, 'Failed to submit link request.');
  }
});

router.get(
  '/children/:regNo/fees',
  requirePortalAuth,
  (req: Request, res: Response) => {
    try {
      const userId = req.portalUser?.uid ?? req.staffUser?.id;
      if (!userId) {
        res.status(401).json({ success: false, error: 'Authentication required.' });
        return;
      }
      const store = getDb();
      const regNo = decodeURIComponent(String(req.params.regNo ?? '')).trim().toUpperCase();
      const link = assertApprovedParentAccess(store, userId, regNo, 'viewFees');

      // Always owner-key by studentRegNo — never parent userId!
      const account = store.financeStudentAccounts.find(
        (a) => a.studentRegNo.toUpperCase() === regNo
      );
      const payments = store.financePayments
        .filter((p) => p.studentRegNo.toUpperCase() === regNo && p.status === 'CONFIRMED')
        .map((p) => ({
          id: p.id,
          amount: p.amount,
          method: p.method,
          reference: p.referenceNumber,
          paidAt: p.paidAt,
        }));
      const totalPaid = payments.reduce((s, p) => s + Number(p.amount ?? 0), 0);
      const totalFees = Number(account?.totalFees ?? 0);

      res.json({
        success: true,
        data: {
          studentRegistrationNumber: regNo,
          canMakePayments: link.permissions.makePayments,
          totalFeesKes: totalFees,
          totalPaidKes: totalPaid,
          balanceKes: Math.max(0, totalFees - totalPaid),
          recentConfirmedPayments: payments.slice(0, 20),
        },
      });
    } catch (err) {
      handleParentError(res, err, 'Unable to load student fee summary.');
    }
  }
);

router.get(
  '/children/:regNo/results',
  requirePortalAuth,
  (req: Request, res: Response) => {
    try {
      const userId = req.portalUser?.uid ?? req.staffUser?.id;
      if (!userId) {
        res.status(401).json({ success: false, error: 'Authentication required.' });
        return;
      }
      const store = getDb();
      const regNo = decodeURIComponent(String(req.params.regNo ?? '')).trim().toUpperCase();
      assertApprovedParentAccess(store, userId, regNo, 'viewResults');
      res.json({
        success: true,
        data: {
          studentRegistrationNumber: regNo,
          notice: 'Official released results will appear here once published by Examinations.',
          items: [],
        },
      });
    } catch (err) {
      handleParentError(res, err, 'Unable to load student results.');
    }
  }
);

// Staff review / approval / revocation routes
router.get(
  '/admin/link-requests',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.PARENT_LINK_REVIEW),
  (req: Request, res: Response) => {
    const store = getDb();
    const slice = ensureParentPortalSlice(store);
    const statusFilter = String(req.query.status ?? 'ALL').toUpperCase();
    const items =
      statusFilter === 'ALL'
        ? slice.linkRequests
        : slice.linkRequests.filter((r) => r.status === statusFilter);
    res.json({ success: true, data: items });
  }
);

router.post(
  '/admin/link-requests/:requestId/review',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.PARENT_LINK_APPROVE),
  (req: Request, res: Response) => {
    try {
      const decision = String(req.body?.decision ?? '').trim().toUpperCase();
      if (!['UNDER_REVIEW', 'APPROVED', 'REJECTED', 'REVOKED'].includes(decision)) {
        res.status(400).json({
          success: false,
          error: 'Decision must be UNDER_REVIEW, APPROVED, REJECTED, or REVOKED.',
        });
        return;
      }
      const store = getDb();
      const staff = req.staffUser!;
      const updated = reviewParentLinkRequest(store, {
        requestId: String(req.params.requestId),
        decision: decision as 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'REVOKED',
        permissions: req.body?.permissions,
        reviewNotes: req.body?.reviewNotes ? String(req.body.reviewNotes) : undefined,
        actorId: staff.id,
        actorName: staff.fullName,
      });
      saveDb(store);
      res.json({ success: true, data: updated });
    } catch (err) {
      handleParentError(res, err, 'Failed to review parent link request.');
    }
  }
);

export default router;
