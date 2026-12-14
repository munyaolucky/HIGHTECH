import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { hasAnyStaffPermission, resolveActorIdentity } from '../../lib/accessScope.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { cleanOperationalSliceIfNoDemo } from '../../lib/productionDataPolicy.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  createLibraryModuleSeed,
  getNairobiTodayDate,
  type LibraryModuleState,
  type LibraryReservationRecord,
} from '../operations/operationalDomains.state.ts';
import type { BookLoan, LibraryBook } from '../../../src/types/index.ts';

const router = Router();
router.use(requirePortalAuth);

function getLibraryState(): LibraryModuleState {
  const db = getDb();
  if (!db.libraryState) {
    db.libraryState = cleanOperationalSliceIfNoDemo('libraryState', createLibraryModuleSeed());
    saveDb(db);
  }
  return db.libraryState;
}

function canManageLibrary(req: Request): boolean {
  return Boolean(
    req.staffUser &&
      (hasAnyStaffPermission(req.staffUser, [STAFF_PERMISSIONS.LIBRARY_MANAGE]) ||
        ['ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR'].includes(req.staffUser.role))
  );
}

router.get('/state', (req: Request, res: Response) => {
  const state = getLibraryState();
  if (canManageLibrary(req)) {
    res.json({ success: true, data: state });
    return;
  }

  const actor = resolveActorIdentity(req);
  const regNo = (actor?.regNo ?? '').toUpperCase();
  res.json({
    success: true,
    data: {
      books: state.books,
      digitalResources: state.digitalResources,
      loans: regNo ? state.loans.filter((l) => l.borrowerRegNo.toUpperCase() === regNo) : [],
      reservations: regNo
        ? state.reservations.filter((r) => r.studentRegNo.toUpperCase() === regNo)
        : [],
      auditLog: [],
    },
  });
});

router.post('/books', (req: Request, res: Response) => {
  if (!canManageLibrary(req)) {
    res.status(403).json({ success: false, error: 'Librarian permission required to catalogue books.' });
    return;
  }
  const db = getDb();
  const state = getLibraryState();
  const title = String(req.body?.title ?? '').trim();
  const author = String(req.body?.author ?? '').trim();
  const isbn = String(req.body?.isbn ?? '').trim();
  const barcode = String(req.body?.barcode ?? `BC-LIB-${Date.now().toString().slice(-5)}`)
    .trim()
    .toUpperCase();
  const totalCopies = Math.max(1, Number(req.body?.totalCopies ?? 1));

  if (!title || !author || !isbn) {
    res.status(400).json({ success: false, error: 'Title, author, and ISBN are required.' });
    return;
  }
  if (state.books.some((b) => b.barcode.toUpperCase() === barcode)) {
    res.status(409).json({ success: false, error: `Barcode ${barcode} already exists in catalogue.` });
    return;
  }

  const book: LibraryBook = {
    id: `book-${crypto.randomUUID().slice(0, 6)}`,
    isbn,
    barcode,
    title,
    author,
    publisher: String(req.body?.publisher ?? 'Academic Press'),
    edition: String(req.body?.edition ?? '1st Edition'),
    year: Number(req.body?.year ?? 2026),
    category: String(req.body?.category ?? 'Computer Science'),
    classificationNumber: String(req.body?.classificationNumber ?? '005.1 GEN'),
    shelfLocation: String(req.body?.shelfLocation ?? 'Level 2, Bay A, Shelf 1'),
    campus: String(req.body?.campus ?? 'Nairobi Main Campus'),
    totalCopies,
    availableCopies: totalCopies,
  };

  state.books.unshift(book);
  const actor = resolveActorIdentity(req)!;
  state.auditLog.unshift({
    id: `libaud-${Date.now()}`,
    actor: `${actor.name} (${actor.role})`,
    action: `Catalogued ${book.title} (${book.barcode}, ${totalCopies} copies).`,
    timestamp: new Date().toISOString(),
  });
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'LIBRARY_BOOK_ADDED',
    description: `Catalogued book ${book.title} (${book.barcode}).`,
  });
  saveDb(db);
  res.status(201).json({ success: true, data: book });
});

router.post('/loans', (req: Request, res: Response) => {
  if (!canManageLibrary(req)) {
    res.status(403).json({ success: false, error: 'Librarian permission required to issue loans.' });
    return;
  }
  const db = getDb();
  const state = getLibraryState();
  const barcode = String(req.body?.barcode ?? '').trim().toUpperCase();
  const borrowerRegNo = String(req.body?.borrowerRegNo ?? '').trim().toUpperCase();
  const borrowerName = String(req.body?.borrowerName ?? 'Registered Student').trim();

  if (!barcode || !borrowerRegNo) {
    res.status(400).json({ success: false, error: 'Book barcode and borrower registration number are required.' });
    return;
  }

  const book = state.books.find((b) => b.barcode.toUpperCase() === barcode);
  if (!book) {
    res.status(404).json({ success: false, error: `Book barcode ${barcode} not found.` });
    return;
  }
  if (book.availableCopies <= 0) {
    res.status(409).json({ success: false, error: `No copies of ${book.title} are currently available.` });
    return;
  }

  const duplicateActive = state.loans.find(
    (l) =>
      l.barcode.toUpperCase() === barcode &&
      l.borrowerRegNo.toUpperCase() === borrowerRegNo &&
      ['BORROWED', 'OVERDUE'].includes(l.status)
  );
  if (duplicateActive) {
    res.status(409).json({
      success: false,
      error: `Borrower ${borrowerRegNo} already holds an active loan for ${barcode}.`,
    });
    return;
  }

  const borrowDate = getNairobiTodayDate();
  const dueDate =
    req.body?.dueDate ||
    new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);

  book.availableCopies -= 1;
  const loan: BookLoan = {
    id: `ln-${crypto.randomUUID().slice(0, 6)}`,
    barcode: book.barcode,
    bookTitle: book.title,
    borrowerName,
    borrowerRegNo,
    borrowDate,
    dueDate: String(dueDate),
    status: 'BORROWED',
    fineAmount: 0,
  };
  state.loans.unshift(loan);

  const actor = resolveActorIdentity(req)!;
  state.auditLog.unshift({
    id: `libaud-${Date.now()}`,
    actor: `${actor.name} (${actor.role})`,
    action: `Issued ${book.barcode} to ${borrowerRegNo} (due ${loan.dueDate}).`,
    timestamp: new Date().toISOString(),
  });
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'LIBRARY_LOAN_ISSUED',
    description: `Issued ${book.barcode} to ${borrowerRegNo}.`,
  });
  saveDb(db);
  res.status(201).json({ success: true, data: loan });
});

router.post('/loans/:id/return', (req: Request, res: Response) => {
  if (!canManageLibrary(req)) {
    res.status(403).json({ success: false, error: 'Librarian permission required to return books.' });
    return;
  }
  const db = getDb();
  const state = getLibraryState();
  const loan = state.loans.find((l) => l.id === String(req.params.id));
  if (!loan) {
    res.status(404).json({ success: false, error: 'Loan record not found.' });
    return;
  }
  if (loan.status === 'RETURNED') {
    res.status(409).json({ success: false, error: 'Book loan is already returned.' });
    return;
  }

  const returnDate = String(req.body?.returnDate ?? getNairobiTodayDate());
  const dueMs = Date.parse(loan.dueDate);
  const retMs = Date.parse(returnDate);
  const daysLate =
    Number.isFinite(dueMs) && Number.isFinite(retMs)
      ? Math.max(0, Math.floor((retMs - dueMs) / 86_400_000))
      : 0;
  const fineAmount = daysLate * 50;

  loan.status = 'RETURNED';
  loan.returnDate = returnDate;
  loan.fineAmount = Math.max(loan.fineAmount, fineAmount);

  const book = state.books.find((b) => b.barcode.toUpperCase() === loan.barcode.toUpperCase());
  if (book) {
    book.availableCopies = Math.min(book.totalCopies, book.availableCopies + 1);
  }

  const actor = resolveActorIdentity(req)!;
  state.auditLog.unshift({
    id: `libaud-${Date.now()}`,
    actor: `${actor.name} (${actor.role})`,
    action: `Checked in ${loan.barcode} from ${loan.borrowerRegNo} (${daysLate}d late, fine KES ${loan.fineAmount}).`,
    timestamp: new Date().toISOString(),
  });
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'LIBRARY_LOAN_RETURNED',
    description: `Returned ${loan.barcode} from ${loan.borrowerRegNo}; overdue fine KES ${loan.fineAmount}.`,
  });
  saveDb(db);
  res.json({ success: true, data: loan });
});

router.post('/loans/:id/renew', (req: Request, res: Response) => {
  const db = getDb();
  const state = getLibraryState();
  const loan = state.loans.find((l) => l.id === String(req.params.id));
  if (!loan) {
    res.status(404).json({ success: false, error: 'Loan record not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  if (!canManageLibrary(req) && actor.regNo?.toUpperCase() !== loan.borrowerRegNo.toUpperCase()) {
    res.status(403).json({ success: false, error: 'Not authorized to renew this loan.' });
    return;
  }
  if (loan.status !== 'BORROWED' || loan.fineAmount > 0 || loan.dueDate < getNairobiTodayDate()) {
    res.status(409).json({
      success: false,
      error: 'Overdue or fined book loans cannot be renewed until cleared by the librarian.',
    });
    return;
  }

  const baseMs = Date.parse(loan.dueDate) || Date.now();
  loan.dueDate = new Date(baseMs + 14 * 86_400_000).toISOString().slice(0, 10);
  saveDb(db);
  res.json({ success: true, data: loan });
});

router.post('/reservations', (req: Request, res: Response) => {
  const db = getDb();
  const state = getLibraryState();
  const actor = resolveActorIdentity(req)!;
  const barcode = String(req.body?.barcode ?? '').trim().toUpperCase();
  const book = state.books.find((b) => b.barcode.toUpperCase() === barcode);
  if (!book) {
    res.status(404).json({ success: false, error: 'Book not found for reservation.' });
    return;
  }

  const studentRegNo = (
    req.body?.studentRegNo && canManageLibrary(req)
      ? String(req.body.studentRegNo)
      : actor.regNo ?? 'GUEST'
  ).toUpperCase();

  const reservation: LibraryReservationRecord = {
    id: `libres-${crypto.randomUUID().slice(0, 6)}`,
    barcode: book.barcode,
    bookTitle: book.title,
    studentRegNo,
    studentName: String(req.body?.studentName ?? actor.name),
    status: book.availableCopies > 0 ? 'READY' : 'PENDING',
    createdAt: new Date().toISOString(),
  };
  state.reservations.unshift(reservation);
  saveDb(db);
  res.status(201).json({ success: true, data: reservation });
});

router.get('/clearance/:studentRegNo', (req: Request, res: Response) => {
  const actor = resolveActorIdentity(req)!;
  const targetRegNo = String(req.params.studentRegNo ?? '').trim().toUpperCase();
  const isStaffAllowed =
    canManageLibrary(req) ||
    hasAnyStaffPermission(req.staffUser, [
      STAFF_PERMISSIONS.STUDENTS_VIEW,
      STAFF_PERMISSIONS.FINANCE_VIEW,
    ]);

  if (!isStaffAllowed && actor.regNo?.toUpperCase() !== targetRegNo) {
    res.status(403).json({ success: false, error: 'Access denied to student library clearance.' });
    return;
  }

  const state = getLibraryState();
  const today = getNairobiTodayDate();
  const loans = state.loans.filter((l) => l.borrowerRegNo.toUpperCase() === targetRegNo);
  const overdueCount = loans.filter(
    (l) => l.status === 'OVERDUE' || (l.status === 'BORROWED' && l.dueDate < today)
  ).length;
  const activeLoansCount = loans.filter((l) => l.status === 'BORROWED' || l.status === 'OVERDUE').length;
  const unpaidFinesKes = loans.reduce((sum, l) => sum + Number(l.fineAmount ?? 0), 0);

  res.json({
    success: true,
    data: {
      studentRegNo: targetRegNo,
      cleared: overdueCount === 0 && unpaidFinesKes <= 0,
      overdueCount,
      activeLoansCount,
      unpaidFinesKes,
    },
  });
});

export default router;
