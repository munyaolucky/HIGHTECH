import { Router, type Request, type Response } from 'express';
import { requirePortalAuth } from '../../middleware/auth.ts';

export interface ProcurementActor {
  id: string;
  name: string;
  role: string;
  permissions: string[];
  isStudent: boolean;
}

function buildActor(req: Request): ProcurementActor {
  const isStudent =
    !req.staffUser ||
    req.portalUser?.primaryRole?.trim().toUpperCase() === 'STUDENT';

  if (req.staffUser && !isStudent) {
    return {
      id: req.staffUser.id,
      name: req.staffUser.fullName,
      role: String(req.staffUser.role),
      permissions: req.staffUser.permissions || [],
      isStudent: false,
    };
  }

  return {
    id: req.portalUser?.uid || 'unknown',
    name: req.portalUser?.fullName || 'Student Candidate',
    role: req.portalUser?.primaryRole || 'STUDENT',
    permissions: [],
    isStudent: true,
  };
}

function handleError(res: Response, err: unknown): void {
  const message = err instanceof Error ? err.message : 'Procurement service error.';
  res.status(500).json({ success: false, error: message });
}

const procurementRouter = Router();
procurementRouter.use(requirePortalAuth);

// Purchase Requisitions
procurementRouter.get('/requisitions', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

procurementRouter.post('/requisitions', (req, res) => {
  try {
    const actor = buildActor(req);
    res.json({ success: true, data: { id: `PR-${Date.now()}`, ...req.body, requestedBy: actor.name, status: 'PENDING' } });
  } catch (err) {
    handleError(res, err);
  }
});

// Purchase Orders
procurementRouter.get('/orders', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

procurementRouter.post('/orders', (req, res) => {
  try {
    res.json({ success: true, data: { id: `PO-${Date.now()}`, ...req.body, status: 'DRAFT' } });
  } catch (err) {
    handleError(res, err);
  }
});

// Goods Received
procurementRouter.get('/goods-received', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

procurementRouter.post('/goods-received', (req, res) => {
  try {
    res.json({ success: true, data: { id: `GRN-${Date.now()}`, ...req.body, status: 'RECEIVED' } });
  } catch (err) {
    handleError(res, err);
  }
});

// Suppliers
procurementRouter.get('/suppliers', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

procurementRouter.post('/suppliers', (req, res) => {
  try {
    res.json({ success: true, data: { id: `SUP-${Date.now()}`, ...req.body, status: 'ACTIVE' } });
  } catch (err) {
    handleError(res, err);
  }
});

// Quotations
procurementRouter.get('/quotations', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

export default procurementRouter;
export { procurementRouter };