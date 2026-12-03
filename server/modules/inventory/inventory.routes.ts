import { Router, type Request, type Response } from 'express';
import { requirePortalAuth } from '../../middleware/auth.ts';

function handleError(res: Response, err: unknown): void {
  const message = err instanceof Error ? err.message : 'Inventory service error.';
  res.status(500).json({ success: false, error: message });
}

const inventoryRouter = Router();
inventoryRouter.use(requirePortalAuth);

// Stock Items
inventoryRouter.get('/stock', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

inventoryRouter.post('/stock', (req, res) => {
  try {
    res.json({ success: true, data: { id: `STK-${Date.now()}`, ...req.body } });
  } catch (err) {
    handleError(res, err);
  }
});

// Stock Issues
inventoryRouter.get('/issues', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

inventoryRouter.post('/issues', (req, res) => {
  try {
    res.json({ success: true, data: { id: `ISS-${Date.now()}`, ...req.body, status: 'ISSUED' } });
  } catch (err) {
    handleError(res, err);
  }
});

// Stock Transfers
inventoryRouter.get('/transfers', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

inventoryRouter.post('/transfers', (req, res) => {
  try {
    res.json({ success: true, data: { id: `TRF-${Date.now()}`, ...req.body, status: 'PENDING' } });
  } catch (err) {
    handleError(res, err);
  }
});

// Stock Adjustments
inventoryRouter.get('/adjustments', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

inventoryRouter.post('/adjustments', (req, res) => {
  try {
    res.json({ success: true, data: { id: `ADJ-${Date.now()}`, ...req.body, status: 'PENDING' } });
  } catch (err) {
    handleError(res, err);
  }
});

export default inventoryRouter;
export { inventoryRouter };