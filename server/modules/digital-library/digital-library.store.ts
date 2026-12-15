import { randomUUID } from 'node:crypto';
import { getDb, saveDb, type DigitalLibraryStateRecord } from '../../data/store.ts';
import type { CatalogueRepository } from './catalogue/catalogue.service.ts';
import type { LoanRepository } from './circulation/circulation.service.ts';

export function ensureDigitalLibraryState(): DigitalLibraryStateRecord {
  const db = getDb();
  db.digitalLibraryState ??= { resources: [], copies: [], loans: [], research: [] };
  return db.digitalLibraryState;
}

function persist(): void {
  saveDb(getDb());
}

export const catalogueRepository: CatalogueRepository = {
  async create(input: any) {
    const record = {
      id: `dlib-${randomUUID()}`,
      ...input,
      status: input.status ?? 'ACTIVE',
      createdAt: new Date().toISOString(),
    };
    (ensureDigitalLibraryState().resources as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
    persist();
    return { id: record.id };
  },
  async findByCode(code: string) {
    return ensureDigitalLibraryState().resources.find((r) => r.resourceCode === code) ?? null;
  },
  async list(filters: any) {
    let rows = [...ensureDigitalLibraryState().resources];
    if (filters?.resourceType) rows = rows.filter((r) => r.resourceType === filters.resourceType);
    if (filters?.departmentId) rows = rows.filter((r) => r.departmentId === filters.departmentId);
    if (filters?.search) {
      const needle = String(filters.search).toLowerCase();
      rows = rows.filter((r) => String(r.title).toLowerCase().includes(needle) || String(r.resourceCode).toLowerCase().includes(needle));
    }
    return rows;
  },
};

export const loanRepository: LoanRepository = {
  async issue(input: { copyId: string; borrowerId: string; issuedBy: string; dueAt: Date }) {
    const state = ensureDigitalLibraryState();
    const copy = (state.copies as Array<Record<string, unknown>>).find((c) => c.id === input.copyId);
    if (copy) copy.status = 'ON_LOAN';
    const loan = {
      id: `dloan-${randomUUID()}`,
      copyId: input.copyId,
      borrowerId: input.borrowerId,
      issuedBy: input.issuedBy,
      issuedAt: new Date().toISOString(),
      dueAt: input.dueAt.toISOString(),
      returnedAt: null,
      status: 'ACTIVE',
    };
    (state.loans as Array<Record<string, unknown>>).unshift(loan as unknown as Record<string, unknown>);
    persist();
    return { id: loan.id };
  },
};

export function addDigitalCopy(input: Record<string, unknown>) {
  const state = ensureDigitalLibraryState();
  const copy = {
    id: `copy-${randomUUID()}`,
    resourceId: String(input.resourceId ?? ''),
    barcode: String(input.barcode ?? `BC-${randomUUID().slice(0, 8).toUpperCase()}`),
    status: 'AVAILABLE',
    location: input.location ? String(input.location) : null,
    createdAt: new Date().toISOString(),
  };
  (state.copies as Array<Record<string, unknown>>).unshift(copy as unknown as Record<string, unknown>);
  persist();
  return copy;
}

export function returnDigitalLoan(loanId: string) {
  const state = ensureDigitalLibraryState();
  const loan = (state.loans as Array<Record<string, unknown>>).find((l) => l.id === loanId);
  if (!loan) return null;
  loan.status = 'RETURNED';
  loan.returnedAt = new Date().toISOString();
  const copy = (state.copies as Array<Record<string, unknown>>).find((c) => c.id === loan.copyId);
  if (copy) copy.status = 'AVAILABLE';
  persist();
  return loan;
}
