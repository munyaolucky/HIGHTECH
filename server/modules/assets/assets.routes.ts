import { Router, type Request, type Response } from 'express';
import { requirePortalAuth } from '../../middleware/auth.ts';

function handleError(res: Response, err: unknown): void {
  const message = err instanceof Error ? err.message : 'Asset service error.';
  res.status(500).json({ success: false, error: message });
}

const assetsRouter = Router();
assetsRouter.use(requirePortalAuth);

// Asset Register
assetsRouter.get('/register', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

assetsRouter.post('/register', (req, res) => {
  try {
    res.json({ success: true, data: { id: `AST-${Date.now()}`, ...req.body, status: 'ACTIVE' } });
  } catch (err) {
    handleError(res, err);
  }
});

// Asset Assignment
assetsRouter.get('/assignments', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

assetsRouter.post('/assignments', (req, res) => {
  try {
    res.json({ success: true, data: { id: `ASN-${Date.now()}`, ...req.body, status: 'ASSIGNED' } });
  } catch (err) {
    handleError(res, err);
  }
});

// Asset Maintenance
assetsRouter.get('/maintenance', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

assetsRouter.post('/maintenance', (req, res) => {
  try {
    res.json({ success: true, data: { id: `MNT-${Date.now()}`, ...req.body, status: 'SCHEDULED' } });
  } catch (err) {
    handleError(res, err);
  }
});

// Asset Disposal
assetsRouter.get('/disposals', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

assetsRouter.post('/disposals', (req, res) => {
  try {
    res.json({ success: true, data: { id: `DSP-${Date.now()}`, ...req.body, status: 'PENDING' } });
  } catch (err) {
    handleError(res, err);
  }
});

export default assetsRouter;
export { assetsRouter };