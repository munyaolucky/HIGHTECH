import { Router, type Request, type Response, type NextFunction } from 'express';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor, type ModuleActor } from '../../lib/moduleActor.ts';
import { CatalogueService } from './catalogue/catalogue.service.ts';
import { validateCreateLibraryResource } from './catalogue/catalogue.validation.ts';
import { CirculationService } from './circulation/circulation.service.ts';
import { catalogueRepository, loanRepository, ensureDigitalLibraryState, addDigitalCopy, returnDigitalLoan } from './digital-library.store.ts';

const catalogue = new CatalogueService(catalogueRepository);
const circulation = new CirculationService(loanRepository);

const LIBRARIAN_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'LIBRARIAN', 'REGISTRAR', 'PRINCIPAL']);

function isLibrarian(actor: ModuleActor): boolean {
  return LIBRARIAN_ROLES.has(actor.role);
}

type Handler = (req: Request, res: Response) => Promise<unknown>;
function wrap(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

const router = Router();
router.use(requirePortalAuth);

router.get('/resources', wrap(async (req, res) => {
  const data = await catalogue.listResources({
    resourceType: req.query.resourceType ? String(req.query.resourceType) : undefined,
    departmentId: req.query.departmentId ? String(req.query.departmentId) : undefined,
    search: req.query.search ? String(req.query.search) : undefined,
  });
  return res.json({ success: true, data });
}));

router.post('/resources', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!isLibrarian(actor)) return res.status(403).json({ success: false, error: 'Only librarians can catalogue resources.' });
  const input = (req.body ?? {}) as Parameters<typeof validateCreateLibraryResource>[0];
  const errors = validateCreateLibraryResource(input);
  if (errors.length) return res.status(400).json({ success: false, error: errors.join('; ') });
  try {
    const created = await catalogue.createResource(input);
    const record = ensureDigitalLibraryState().resources.find((r) => r.id === created.id);
    return res.status(201).json({ success: true, data: record ?? created });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not create resource.';
    return res.status(message === 'Duplicate resource code' ? 409 : 400).json({ success: false, error: message });
  }
}));

router.get('/resources/:resourceId/copies', (req: Request, res: Response) => {
  const copies = ensureDigitalLibraryState().copies.filter((c) => c.resourceId === req.params.resourceId);
  res.json({ success: true, data: copies });
});

router.post('/copies', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!isLibrarian(actor)) return res.status(403).json({ success: false, error: 'Only librarians can add copies.' });
  const copy = addDigitalCopy((req.body ?? {}) as Record<string, unknown>);
  return res.status(201).json({ success: true, data: copy });
}));

router.post('/loans/issue', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!isLibrarian(actor)) return res.status(403).json({ success: false, error: 'Only librarians can issue loans.' });
  const copyId = String(req.body?.copyId ?? '');
  const borrowerId = String(req.body?.borrowerId ?? '');
  if (!copyId || !borrowerId) return res.status(400).json({ success: false, error: 'copyId and borrowerId are required.' });
  const copy = ensureDigitalLibraryState().copies.find((c) => c.id === copyId);
  if (!copy) return res.status(404).json({ success: false, error: 'Copy not found.' });
  const dueAt = req.body?.dueAt ? new Date(String(req.body.dueAt)) : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(dueAt.getTime())) return res.status(400).json({ success: false, error: 'Invalid dueAt date.' });
  try {
    const loan = await circulation.issueCopy(
      { id: String(copy.id), status: String(copy.status) },
      borrowerId,
      actor.id,
      dueAt
    );
    const record = ensureDigitalLibraryState().loans.find((l) => l.id === loan.id);
    return res.status(201).json({ success: true, data: record ?? loan });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not issue loan.';
    return res.status(message === 'COPY_NOT_AVAILABLE' ? 409 : 400).json({ success: false, error: message });
  }
}));

router.post('/loans/:loanId/return', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!isLibrarian(actor)) return res.status(403).json({ success: false, error: 'Only librarians can process returns.' });
  const loan = returnDigitalLoan(req.params.loanId);
  if (!loan) return res.status(404).json({ success: false, error: 'Loan not found.' });
  return res.json({ success: true, data: loan });
}));

router.get('/loans/mine', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const mine = ensureDigitalLibraryState().loans.filter((l) => l.borrowerId === actor.id || l.borrowerId === actor.regNo);
  return res.json({ success: true, data: mine });
}));

router.get('/loans', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!isLibrarian(actor)) return res.status(403).json({ success: false, error: 'Only librarians can list all loans.' });
  return res.json({ success: true, data: [...ensureDigitalLibraryState().loans] });
}));

router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = error instanceof Error ? error.message : 'Digital library request failed.';
  return res.status(400).json({ success: false, error: message });
});

export default router;
